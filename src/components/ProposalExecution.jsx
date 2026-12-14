import { selectableA11yProps } from '../utils/selectable.js';
import { reconcileSummaryRows } from '../utils/summaryRows.js';

const formatRowNumber = (number) => String(number || 1).padStart(2, '0');

function ProposalExecution({ proposal, selection, onSelect, isDirectorView = false }) {
  const rows = reconcileSummaryRows(proposal);
  const conceptCount = rows.length;

  if (!rows.length) return null;

  return (
    <section className="legacy-section summary-section">
      <div className="legacy-section-title">
        <span aria-hidden="true">{isDirectorView ? '02' : rows.length > 1 ? '03' : '02'}</span>
        <h2>{conceptCount}종 시안 요약 비교</h2>
      </div>

      <div className="summary-table-wrap">
        <table className="summary-table">
          <thead>
            <tr>
              <th>구분</th>
              <th>핵심 카피</th>
              <th>주 타깃</th>
              <th>배경 컬러</th>
              <th>카피 방향</th>
              <th>BI 준수</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const isSelected = selection?.type === 'summaryRow' && selection.id === row.number;
              const handleSelect = () => onSelect?.({ type: 'summaryRow', id: row.number });
              return (
                <tr
                  className={`summary-row-selectable ${isSelected ? 'selected' : ''}`}
                  key={row.number}
                  onClick={handleSelect}
                  aria-label={`${conceptCount}종 시안 요약 ${formatRowNumber(row.number)} 편집`}
                  {...selectableA11yProps(handleSelect)}
                >
                  <td>{formatRowNumber(row.number)}</td>
                  <td>{row.keyCopy}</td>
                  <td>{row.target}</td>
                  <td>{row.backgroundColor}</td>
                  <td>{row.designCore}</td>
                  <td>{row.biCompliant ? '✓' : '-'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default ProposalExecution;
