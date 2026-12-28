import { extname } from "node:path";

interface FileType {
  type: string;
  startsWith?: Buffer;
  /** DOCX and XLSX are both ZIP files. Only the parts inside tell them apart. */
  contains?: string;
}

const ZIP = Buffer.from([0x50, 0x4b, 0x03, 0x04]);
const JPEG = { type: "image/jpeg", startsWith: Buffer.from([0xff, 0xd8, 0xff]) };
const OFFICE = "application/vnd.openxmlformats-officedocument";

const FILE_TYPES: Record<string, FileType> = {
  ".pdf": { type: "application/pdf", startsWith: Buffer.from("%PDF-") },
  ".docx": {
    type: `${OFFICE}.wordprocessingml.document`,
    startsWith: ZIP,
    contains: "word/document.xml",
  },
  ".xlsx": {
    type: `${OFFICE}.spreadsheetml.sheet`,
    startsWith: ZIP,
    contains: "xl/workbook.xml",
  },
  ".csv": { type: "text/csv" },
  ".jpg": JPEG,
  ".jpeg": JPEG,
  ".png": { type: "image/png", startsWith: Buffer.from("\x89PNG\r\n\x1a\n", "latin1") },
};

export const fileTypeOf = (name: string): FileType | undefined =>
  FILE_TYPES[extname(name).toLowerCase()];

const MACROS = "vbaProject.bin";
const START_LENGTH = 8;

/** Checks the content piece by piece, so the server never holds a whole file in memory. */
export class ContentCheck {
  readonly #fileType: FileType;
  #start = Buffer.alloc(0);
  #end = Buffer.alloc(0);
  #hasPart = false;
  #hasMacros = false;
  #hasZeroByte = false;

  constructor(fileType: FileType) {
    this.#fileType = fileType;
  }

  add(chunk: Buffer): void {
    if (this.#start.length < START_LENGTH) {
      this.#start = Buffer.concat([this.#start, chunk]).subarray(0, START_LENGTH);
    }
    // The end of the last piece comes along, because a name can be split between two pieces.
    const text = Buffer.concat([this.#end, chunk]);
    const { contains } = this.#fileType;
    this.#hasPart ||= contains !== undefined && text.includes(contains);
    this.#hasMacros ||= text.includes(MACROS);
    this.#hasZeroByte ||= chunk.includes(0);
    this.#end = Buffer.from(text.subarray(-Math.max(MACROS.length, contains?.length ?? 0)));
  }

  /** The reason to refuse the content, or undefined when it is fine. */
  problem(): string | undefined {
    const { startsWith, contains } = this.#fileType;
    // CSV has no signature. A zero byte shows that the content is not plain text.
    const matches = startsWith
      ? this.#start.subarray(0, startsWith.length).equals(startsWith)
      : !this.#hasZeroByte;
    if (!matches || (contains && !this.#hasPart)) {
      return "The content of the file does not match its type.";
    }
    return contains && this.#hasMacros ? "A file with macros is not allowed." : undefined;
  }
}
