export function isUploadedFile(value: FormDataEntryValue | null): value is File {
  return Boolean(
    value
    && typeof value === 'object'
    && 'type' in value
    && typeof value.type === 'string'
    && 'size' in value
    && typeof value.size === 'number'
    && 'arrayBuffer' in value
    && typeof value.arrayBuffer === 'function',
  );
}
