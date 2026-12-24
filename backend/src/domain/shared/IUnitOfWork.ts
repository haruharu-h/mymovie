export interface IUnitOfWork {
  // work内の書き込みを、すべて成功かすべて取り消しのどちらかにする。中で外部APIは呼ばない
  // ネストした内側は単独で取り消されない。例外を外側で握りつぶすと、内側の書き込みも確定し得る
  run<T>(work: () => Promise<T>): Promise<T>
}
