import type { CreateAuctionState } from '../hooks/useCreateAuction';
import AuctionSection from './AuctionSection';
export default function AuctionScheduleSection({ hub, embedded = false }: { hub: CreateAuctionState; embedded?: boolean }) {
  const { draft, update, fieldErrors } = hub;
  const content = <>
    <div className="sca-schedule-grid">
      <div>
        <div className="sca-field-label">Bắt đầu</div>
        <div className="sca-two-columns sca-start-choices"><button type="button" aria-pressed={draft.startNow} className={draft.startNow ? 'is-selected' : ''} onClick={() => update('startNow', true)}>Bắt đầu ngay</button><button type="button" aria-pressed={!draft.startNow} className={!draft.startNow ? 'is-selected' : ''} onClick={() => update('startNow', false)}>Lên lịch</button></div>
        {!draft.startNow && <>
          <div className="sca-two-columns"><label className="sca-field"><span>Ngày bắt đầu</span><input id="sca-start-date" type="date" value={draft.startDate} onChange={event => update('startDate', event.target.value)} aria-invalid={!!fieldErrors.startDate} aria-describedby={fieldErrors.startDate ? 'sca-date-error' : undefined} /></label><label className="sca-field"><span>Giờ bắt đầu</span><input type="time" value={draft.startTime} onChange={event => update('startTime', event.target.value)} aria-invalid={!!fieldErrors.startDate} aria-describedby={fieldErrors.startDate ? 'sca-date-error' : undefined} /></label></div>
          {fieldErrors.startDate && <p className="sca-field-error" id="sca-date-error" role="alert">{fieldErrors.startDate}</p>}
        </>}
      </div>
      <div><div className="sca-field-label">Thời lượng</div><div className="sca-duration" role="group" aria-label="Thời lượng đấu giá" tabIndex={-1} aria-invalid={!!fieldErrors.duration} aria-describedby={fieldErrors.duration ? 'sca-duration-error' : undefined}>{[1, 3, 5, 7, 10].map(days => <button key={days} type="button" aria-pressed={draft.duration === String(days)} className={draft.duration === String(days) ? 'is-selected' : ''} onClick={() => update('duration', String(days))}>{days} ngày</button>)}</div>
        {fieldErrors.duration && <p className="sca-field-error" id="sca-duration-error" role="alert">{fieldErrors.duration}</p>}
      </div>
    </div>
    <p className="sca-end-time">Kết thúc dự kiến<br /><strong>{hub.endDate}</strong></p>
    <p className="sca-muted">Thời gian theo múi giờ thiết bị.</p>
  </>;
  return embedded ? content : <AuctionSection number={3} title="Thời gian" caption="Chọn thời điểm bắt đầu và thời lượng phiên.">{content}</AuctionSection>;
}
