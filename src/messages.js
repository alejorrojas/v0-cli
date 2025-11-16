function isArray(value) {
  return Array.isArray(value);
}

function flattenRichText(nodes, acc) {
  nodes.forEach((node) => {
    if (typeof node === 'string') {
      acc.push(node);
    } else if (isArray(node)) {
      const [, , ...children] = node;
      if (children.length) {
        flattenRichText(children, acc);
      }
    }
  });
}

export function extractMessageText(content) {
  if (!content) return '';

  let parsed = content;
  if (typeof content === 'string') {
    try {
      parsed = JSON.parse(content);
    } catch {
      return content;
    }
  }

  if (!isArray(parsed)) {
    return '';
  }

  const textParts = [];

  parsed.forEach(([type, data]) => {
    if (type === 0 && isArray(data)) {
      flattenRichText(data, textParts);
    } else if ((type === 2 || type === 3) && typeof data === 'string') {
      textParts.push(data);
    } else if (type === 1 && data?.title) {
      textParts.push(data.title);
    }
  });

  return textParts
    .map((part) => part.trim())
    .filter(Boolean)
    .join(' ')
    .trim();
}
