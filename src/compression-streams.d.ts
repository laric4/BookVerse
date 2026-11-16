// O TypeScript 5.0 ainda não inclui estes tipos (todos os navegadores modernos já suportam).
type CompressionFormat = 'deflate' | 'deflate-raw' | 'gzip';

declare class CompressionStream implements GenericTransformStream {
  constructor(format: CompressionFormat);
  readonly readable: ReadableStream<Uint8Array>;
  readonly writable: WritableStream<BufferSource>;
}

declare class DecompressionStream implements GenericTransformStream {
  constructor(format: CompressionFormat);
  readonly readable: ReadableStream<Uint8Array>;
  readonly writable: WritableStream<BufferSource>;
}
