import { getPrintStatusLabel } from '../utils/printStatus.js';
import {
  COMMON_MEDICAL_AD_STANDARD_LABEL,
  groupProhibitedForDisplay
} from '../utils/prohibitedDisplay.js';
import { buildProductionDeliveryDisplay } from '../utils/deliveryDisplay.js';

const compact = (items) => (Array.isArray(items) ? items.filter(Boolean) : []);
const EMPTY_VALUES = new Set(['', '-', '없음', '내용 없음', '해당 없음']);
const cleanValue = (value) => String(value || '').trim();
const hasMeaningfulValue = (value) => !EMPTY_VALUES.has(cleanValue(value).toLowerCase());
const uniqueMeaningfulItems = (items) => {
  const seen = new Set();
  return compact(items)
    .map(cleanValue)
    .filter(hasMeaningfulValue)
    .filter((item) => {
      const key = item.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
};

function DeliveryItem({ label, value, items }) {
  const list = uniqueMeaningfulItems(items);
  const text = cleanValue(value);
  if (!list.length && !hasMeaningfulValue(text)) return null;

  return (
    <div className="delivery-item">
      <dt><span aria-hidden="true">✓</span>{label}</dt>
      <dd>
        {list.length ? (
          <ul>{list.map((item, index) => <li key={`${label}-${index}`}>{item}</li>)}</ul>
        ) : text}
      </dd>
    </div>
  );
}

function DeliveryProhibitedItem({ items }) {
  const { hasCommonStandard, additionalItems } = groupProhibitedForDisplay(items);
  if (!hasCommonStandard && !additionalItems.length) return null;

  return (
    <div className="delivery-item prohibited-display-row">
      <dt><span aria-hidden="true">✓</span>금지 요소</dt>
      <dd>
        {hasCommonStandard && (
          <div className="prohibited-display-group">
            <span>공통 기준</span>
            <strong>{COMMON_MEDICAL_AD_STANDARD_LABEL}</strong>
          </div>
        )}
        {additionalItems.length > 0 && (
          <div className="prohibited-display-group">
            <span>병원 측 추가 사항</span>
            <ul>{additionalItems.map((item, index) => <li key={`prohibited-${index}`}>{item}</li>)}</ul>
          </div>
        )}
      </dd>
    </div>
  );
}

function DeliveryRequestItem({ label, value }) {
  const text = cleanValue(value);
  if (!hasMeaningfulValue(text)) return null;

  return (
    <div className="delivery-item">
      <dt><span aria-hidden="true">•</span>{label}</dt>
      <dd className="delivery-request-original">{text}</dd>
    </div>
  );
}

function DeliveryAssetItem({ label, description, assets }) {
  if (!assets.length) return null;
  return (
    <div className="delivery-item delivery-item--assets">
      <dt><span aria-hidden="true">•</span>{label}</dt>
      <dd>
        <p className="delivery-assets-description">{description}</p>
        <div className="delivery-assets-grid">
          {assets.map((asset, index) => (
            <figure key={asset.id || `${label}-${index}`}>
              {asset.previewUrl && <img src={asset.previewUrl} alt={asset.name || `${label} ${index + 1}`} />}
              <figcaption title={asset.name}>{asset.name || `이미지 ${index + 1}`}</figcaption>
            </figure>
          ))}
        </div>
      </dd>
    </div>
  );
}

function DeliveryProductionStatusItem({ outputUsage, fileFormat, medicalAdReview }) {
  const outputValue = cleanValue(outputUsage);
  const fileFormatValue = String(fileFormat || '');
  const reviewValue = cleanValue(medicalAdReview);
  const hasOutput = hasMeaningfulValue(outputValue);
  const hasFileFormat = hasMeaningfulValue(fileFormatValue);
  const hasReview = hasMeaningfulValue(reviewValue);
  if (!hasOutput && !hasFileFormat && !hasReview) return null;

  return (
    <div className="delivery-item delivery-item--combined-status">
      <dl className="delivery-combined-status-list">
        {hasOutput && <div><dt><span aria-hidden="true">•</span>출력 / 활용</dt><dd>{outputValue}</dd></div>}
        {hasFileFormat && <div><dt><span aria-hidden="true">•</span>파일 형식</dt><dd>{fileFormatValue}</dd></div>}
        {hasReview && <div><dt><span aria-hidden="true">•</span>의료광고 검수</dt><dd>{reviewValue}</dd></div>}
      </dl>
    </div>
  );
}

function ProposalProductionDelivery({ proposal, selection, onSelect }) {
  const summary = proposal.requestSummary || {};
  const production = summary.production || {};
  const productionInfo = proposal.productionInfo || {};
  const delivery = buildProductionDeliveryDisplay(proposal);
  const isSelected = selection?.type === 'requestSummary';
  const handleEdit = () => onSelect?.({ type: 'requestSummary', id: 'requestSummary' });

  return (
    <section className="legacy-section delivery-section">
      <div className="document-section-heading">
        <p>{(proposal.concepts || []).length > 1 ? '04' : '03'}</p>
        <h2>제작 전달 사항</h2>
        <button type="button" className="section-edit-button" onClick={handleEdit}>전달 사항 편집</button>
      </div>
      <dl className={`delivery-grid ${isSelected ? 'is-edit-selected' : ''}`}>
        <DeliveryRequestItem
          label="필수 요청사항"
          value={delivery.requiredFacts}
        />
        <DeliveryProhibitedItem items={delivery.prohibited} />
        <DeliveryProductionStatusItem
          outputUsage={[
            production.printStatus || getPrintStatusLabel(productionInfo.isPrintNeeded),
            production.medium,
            production.usageDate
          ].filter(hasMeaningfulValue).join(' · ')}
          fileFormat={productionInfo.fileFormat}
          medicalAdReview={productionInfo.medicalAdReviewStatus}
        />
        <DeliveryRequestItem
          label="기타 요청사항"
          value={delivery.meetingNotes}
        />
        <DeliveryAssetItem
          label="참고 이미지"
          description="디자인 분위기와 레이아웃 참고용"
          assets={delivery.referenceAssets}
        />
        <DeliveryAssetItem
          label="사용할 자료"
          description="실제 디자인에 사용해야 하는 이미지 또는 소재"
          assets={delivery.requiredAssets}
        />
      </dl>
    </section>
  );
}

export default ProposalProductionDelivery;
