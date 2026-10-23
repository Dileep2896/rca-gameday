import { number, percent } from "../format";
export function TokenMeter({
  naive,
  packed,
}: {
  naive: number;
  packed: number;
}) {
  return (
    <div className="token-meter">
      <div className="token-row">
        <span>Templated context</span>
        <code>
          {number(naive)} <small>tokens</small>
        </code>
      </div>
      <div className="token-bar naive">
        <i />
      </div>
      <div className="token-row">
        <span className="accent">Packed evidence</span>
        <code className="accent">
          {number(packed)} <small>tokens</small>
        </code>
      </div>
      <div className="token-bar">
        <i
          style={{
            width: `${Math.max(0.5, (packed / Math.max(1, naive)) * 100)}%`,
          }}
        />
      </div>
      <div className="token-saving">
        <strong>↓ {percent(naive ? 1 - packed / naive : 0)}</strong>
        <span>fewer estimated prompt tokens</span>
      </div>
      <p className="microcopy">
        Approximation: ceil(characters ÷ 4). Not provider billing.
      </p>
    </div>
  );
}
