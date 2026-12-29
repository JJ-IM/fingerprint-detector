import fs from "fs/promises";
import path from "path";

const LOG_DIR = path.join(process.cwd(), "logs");

/**
 * 크기 제한이 있는 로그 파일.
 * 쓰기를 한 줄로 세워 비동기로 처리하므로 요청 응답을 막지 않고 줄 순서도 지켜진다.
 * 한도를 넘으면 .old로 한 세대만 보관한다.
 */
export class LogFile {
  private readonly file: string;
  private size: number | null = null;
  private queue: Promise<void> = Promise.resolve();

  constructor(name: string, private readonly maxBytes: number) {
    this.file = path.join(LOG_DIR, name);
  }

  append(line: string): void {
    this.queue = this.queue
      .then(() => this.write(line + "\n"))
      // 로그 실패가 요청 처리에 영향을 주면 안 된다
      .catch(() => {});
  }

  private async write(text: string) {
    if (this.size === null) {
      await fs.mkdir(LOG_DIR, { recursive: true });
      this.size = await fs.stat(this.file).then(
        (s) => s.size,
        () => 0
      );
    }
    if (this.size >= this.maxBytes) {
      await fs.rename(this.file, `${this.file}.old`);
      this.size = 0;
    }
    await fs.appendFile(this.file, text, "utf-8");
    this.size += Buffer.byteLength(text);
  }
}
