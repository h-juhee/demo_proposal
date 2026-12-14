function ProposalOverview({ proposal }) {
  const principles = proposal.strategyPrinciples || [];

  if (!principles.length) return null;

  return (
    <section className="legacy-section strategy-principles-section">
      <div className="legacy-section-title">
        <span aria-hidden="true" />
        <h2>기획 전략 방향</h2>
      </div>

      <div className="strategy-principles-grid">
        {principles.map((item, index) => {
          return (
            <article
              className="strategy-principle-card"
              key={`${item.title}-${index}`}
            >
              <p>{item.label || `원칙 ${String(index + 1).padStart(2, '0')}`}</p>
              <h3>{item.title}</h3>
              <div>{item.description}</div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

export default ProposalOverview;
