const SHORT_TEXT_THRESHOLD = 80;

export function evaluateArchiveQuality({
  sourceQuality,
  article,
  markdown,
  images = [],
  failedImages = []
}) {
  const warnings = [];
  const localImageReferences = getLocalImageReferences(markdown);
  const linkCount = countMarkdownLinks(markdown);
  const imageFilenames = new Set(images.map((image) => image.filename));
  const sourceImageCount = article.sourceImageCount ?? images.length + failedImages.length;
  const sourceLinkCount = article.sourceLinkCount ?? linkCount;

  if (!article.title?.trim()) {
    warnings.push('Missing article title.');
  }

  if ((article.textLength ?? 0) < SHORT_TEXT_THRESHOLD) {
    warnings.push(`Extracted article text is short (${article.textLength ?? 0} characters); review manually.`);
  }

  if (sourceImageCount > 0 && images.length === 0) {
    warnings.push(`Source article had ${sourceImageCount} image(s), but no images were archived.`);
  }

  for (const reference of localImageReferences) {
    const filename = reference.split('/').at(-1);
    if (!imageFilenames.has(filename)) {
      warnings.push(`Broken local image reference in Markdown: ${reference}`);
    }
  }

  if (sourceLinkCount > 0 && linkCount === 0) {
    warnings.push(`Source article had ${sourceLinkCount} link(s), but Markdown has no links.`);
  }

  if (failedImages.length) {
    warnings.push(`${failedImages.length} image(s) failed to download.`);
  }

  return {
    quality: warnings.length ? 'needs-review' : sourceQuality,
    warnings,
    metrics: {
      textLength: article.textLength ?? 0,
      imageCount: images.length,
      failedImageCount: failedImages.length,
      sourceImageCount,
      linkCount,
      sourceLinkCount,
      localImageReferenceCount: localImageReferences.length
    }
  };
}

function getLocalImageReferences(markdown) {
  const fromMarkdown = [...markdown.matchAll(/!\[[^\]]*]\(([^)]+)\)/g)]
    .map((match) => match[1].trim());
  const fromHtml = [...markdown.matchAll(/<img\b[^>]*\bsrc=["']([^"']+)["']/gi)]
    .map((match) => match[1].trim());

  return [...fromMarkdown, ...fromHtml]
    .map((reference) => reference.replace(/^\.\//, ''))
    .filter((reference) => reference.startsWith('assets/'));
}

function countMarkdownLinks(markdown) {
  return [...markdown.matchAll(/(?<!!)\[[^\]]+]\(([^)]+)\)/g)].length;
}
