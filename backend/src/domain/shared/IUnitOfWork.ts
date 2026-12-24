export interface IUnitOfWork {
  // work内の書き込みを、すべて成功かすべて取り消しのどちらかにする。中で外部APIは呼ばない
  run<T>(work: () => Promise<T>): Promise<T>
}
