// Lucian UX/UI Prompt #079 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#079
import { useEffect, useState } from 'react';
import AsyncImage from '../AsyncImage/AsyncImage';
import LoadingRegion from './LoadingRegion';
import RevealSlot from './RevealSlot';
import Skeleton from './Skeleton';
import './loading.css';

type PreviewTheme = 'system' | 'light' | 'dark';
const brokenImageSource = '/__loading-preview-broken-image__.png';

/** Development preview for skeleton, image and theme states. */
export default function LoadingPreview({ imageSrc }: { imageSrc?: string }) {
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const [draftSource, setDraftSource] = useState(imageSrc ?? '');
  const [activeSource, setActiveSource] = useState<string | null>(imageSrc || null);
  const [theme, setTheme] = useState<PreviewTheme>('system');

  useEffect(() => {
    setDraftSource(imageSrc ?? '');
    setActiveSource(imageSrc || null);
  }, [imageSrc]);

  const replay = () => {
    setLoading(true);
    setAttempt(value => value + 1);
  };

  return <main className="u079-preview" data-theme={theme}>
    <form className="u079-preview__controls" onSubmit={event => { event.preventDefault(); setActiveSource(draftSource.trim() || null); }}>
      <label className="u079-preview__source-label">Nguồn ảnh
        <input type="url" value={draftSource} onChange={event => setDraftSource(event.target.value)} placeholder="Dán URL ảnh để kiểm tra" />
      </label>
      <button type="submit">Áp dụng URL</button>
      <button type="button" onClick={() => setActiveSource(null)}>Ảnh trống</button>
      <button type="button" onClick={() => setActiveSource(brokenImageSource)}>Ảnh lỗi</button>
      <label className="u079-preview__theme-label">Giao diện
        <select value={theme} onChange={event => setTheme(event.target.value as PreviewTheme)}>
          <option value="system">Theo hệ thống</option>
          <option value="light">Sáng</option>
          <option value="dark">Tối</option>
        </select>
      </label>
    </form>

    <section className="u079-preview__card" aria-label="Xem trước skeleton bloom">
      <button className="u079-preview__reload" type="button" aria-label={loading ? 'Hiện nội dung xem trước' : 'Chạy lại hiệu ứng'} onClick={() => loading ? setLoading(false) : replay()}>
        <i className="bi bi-arrow-clockwise" aria-hidden="true" />
      </button>
      <LoadingRegion key={attempt} state={loading ? 'initial-loading' : 'ready'} label="Đang tải nội dung xem trước" reveal skeleton={<><div className="u079-preview__head"><Skeleton shape="circle" width={42} height={42} /><div className="u079-stack"><Skeleton width={110} height={13} radius={7} /><Skeleton width={70} height={11} radius={7} /></div></div><Skeleton width="100%" height={256} radius={20} className="u079-preview__skeleton-image" /><div className="u079-preview__actions"><Skeleton width={70} height={30} radius={15} /><Skeleton width={70} height={30} radius={15} /><Skeleton width={70} height={30} radius={15} /></div><div className="u079-preview__text"><Skeleton height={12} /><Skeleton width="86%" height={12} /><Skeleton width="58%" height={12} /></div></>}>
        <div className="u079-preview__head"><RevealSlot index={0}><span className="u079-preview__avatar" /></RevealSlot><div className="u079-preview__identity"><RevealSlot index={1}><strong>Nội dung xem trước</strong></RevealSlot><RevealSlot index={2}><small>Trạng thái tải</small></RevealSlot></div></div>
        <RevealSlot index={3} media className="u079-preview__image"><AsyncImage src={activeSource} alt="Hình xem trước" aspectRatio="1 / 1" loading="eager" reveal /></RevealSlot>
        <div className="u079-preview__actions"><RevealSlot index={4}><span>♡ 128</span></RevealSlot><RevealSlot index={5}><span>↗ Chia sẻ</span></RevealSlot><RevealSlot index={6}><span>☆ Lưu</span></RevealSlot></div>
        <div className="u079-preview__text"><RevealSlot index={7}>Ảnh xuất hiện sau khi tải và giải mã.</RevealSlot><RevealSlot index={8}>Đổi nguồn ảnh để kiểm tra cập nhật nhanh.</RevealSlot><RevealSlot index={9}>Chuyển giao diện và thử chế độ giảm chuyển động.</RevealSlot></div>
      </LoadingRegion>
    </section>
  </main>;
}
