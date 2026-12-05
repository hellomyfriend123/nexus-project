export default function ResultAvailability({ error }: { error: string }) {
  return <main className="ar-page nx-container"><section className="ar-panel ar-availability"><p role="alert">{error || 'Chưa có kết quả đấu giá.'}</p></section></main>;
}
