import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { createMcpServer } from '../src/mcp/server.js';

async function connectedClient(server) {
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: 'test-client', version: '0.0.0' });
  await Promise.all([
    server.connect(serverTransport),
    client.connect(clientTransport)
  ]);
  return client;
}

async function withServer(options, run) {
  const server = createMcpServer(options);
  const client = await connectedClient(server);
  try {
    await run(client);
  } finally {
    await client.close();
    await server.close();
  }
}

test('exposes the three article tools over the MCP protocol', async () => {
  await withServer({ cwd: os.tmpdir() }, async (client) => {
    const { tools } = await client.listTools();

    assert.deepEqual(
      tools.map((tool) => tool.name).sort(),
      ['auth_status', 'read_article', 'save_article']
    );

    const save = tools.find((tool) => tool.name === 'save_article');
    assert.match(save.description, /WeChat/);
    assert.equal(save.inputSchema.type, 'object');
    assert.ok(save.inputSchema.properties.url);
  });
});

test('save_article uses the config default output directory', async () => {
  const calls = [];
  const cwd = os.tmpdir();

  await withServer({
    cwd,
    saveArticle: async (options) => {
      calls.push(options);
      return {
        articleDir: path.join(options.outDir, 'demo'),
        markdownPath: path.join(options.outDir, 'demo', 'index.md'),
        manifest: {
          title: 'Demo',
          source: { id: 'generic' },
          quality: 'good',
          warnings: [],
          images: [{}, {}],
          failedImages: []
        }
      };
    }
  }, async (client) => {
    const result = await client.callTool({
      name: 'save_article',
      arguments: { url: 'https://example.com/article' }
    });

    assert.notEqual(result.isError, true);
    const payload = JSON.parse(result.content[0].text);
    assert.equal(payload.status, 'saved');
    assert.equal(payload.title, 'Demo');
    assert.equal(payload.imageCount, 2);
    assert.equal(calls[0].url, 'https://example.com/article');
    assert.equal(calls[0].outDir, path.resolve(cwd, 'articles'));
    assert.equal(calls[0].frontMatter, true);
    assert.equal(calls[0].force, false);
  });
});

test('save_article prefers the tool argument, then the server default, and expands ~', async () => {
  const calls = [];
  const saveArticle = async (options) => {
    calls.push(options);
    return {
      articleDir: options.outDir,
      markdownPath: path.join(options.outDir, 'index.md'),
      manifest: {
        title: 'T',
        source: { id: 'generic' },
        quality: 'good',
        warnings: [],
        images: [],
        failedImages: []
      }
    };
  };

  await withServer({ cwd: '/base', defaultOut: '/server/default', saveArticle }, async (client) => {
    await client.callTool({
      name: 'save_article',
      arguments: { url: 'https://example.com/a', outDir: '~/notes' }
    });
    await client.callTool({
      name: 'save_article',
      arguments: { url: 'https://example.com/b' }
    });

    assert.equal(calls[0].outDir, path.join(os.homedir(), 'notes'));
    assert.equal(calls[1].outDir, '/server/default');
  });
});

test('save_article reports skipped archives', async () => {
  await withServer({
    cwd: os.tmpdir(),
    saveArticle: async () => ({ skipped: true, articleDir: '/tmp/articles/demo' })
  }, async (client) => {
    const result = await client.callTool({
      name: 'save_article',
      arguments: { url: 'https://example.com/article', skipExisting: true }
    });

    const payload = JSON.parse(result.content[0].text);
    assert.equal(payload.status, 'skipped');
    assert.equal(payload.articleDir, '/tmp/articles/demo');
  });
});

test('save_article surfaces errors as tool errors, not protocol failures', async () => {
  await withServer({
    cwd: os.tmpdir(),
    saveArticle: async () => {
      throw new Error('zhihu login required. Run: article2md auth login zhihu');
    }
  }, async (client) => {
    const result = await client.callTool({
      name: 'save_article',
      arguments: { url: 'https://zhuanlan.zhihu.com/p/1' }
    });

    assert.equal(result.isError, true);
    assert.match(result.content[0].text, /auth login zhihu/);
  });
});

test('read_article returns markdown text', async () => {
  const calls = [];
  await withServer({
    cwd: os.tmpdir(),
    captureArticleMarkdown: async (options) => {
      calls.push(options);
      return { markdown: '---\ntitle: "Demo"\n---\n\n# Demo\n' };
    }
  }, async (client) => {
    const result = await client.callTool({
      name: 'read_article',
      arguments: { url: 'https://example.com/article', frontMatter: false }
    });

    assert.notEqual(result.isError, true);
    assert.match(result.content[0].text, /# Demo/);
    assert.equal(calls[0].frontMatter, false);
  });
});

test('auth_status lists saved sessions', async () => {
  await withServer({
    cwd: os.tmpdir(),
    listSessionStatus: async () => ([
      { id: 'zhihu', present: true, savedAt: '2026-08-01T00:00:00.000Z', path: '/x' },
      { id: 'weixin', present: false, savedAt: null, path: '/y' },
      { id: 'xiaohongshu', present: false, savedAt: null, path: '/z' }
    ])
  }, async (client) => {
    const result = await client.callTool({ name: 'auth_status', arguments: {} });
    const payload = JSON.parse(result.content[0].text);

    assert.equal(payload.sessions.length, 3);
    assert.deepEqual(payload.sessions[0], {
      id: 'zhihu',
      present: true,
      savedAt: '2026-08-01T00:00:00.000Z'
    });
    assert.equal(Object.hasOwn(payload.sessions[0], 'path'), false);
  });
});

test('rejects an invalid URL before running the pipeline', async () => {
  await withServer({
    cwd: os.tmpdir(),
    saveArticle: async () => {
      throw new Error('should not be reached');
    }
  }, async (client) => {
    const result = await client.callTool({
      name: 'save_article',
      arguments: { url: 'not-a-url' }
    });

    assert.equal(result.isError, true);
    assert.doesNotMatch(result.content[0].text, /should not be reached/);
  });
});
