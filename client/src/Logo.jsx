/** Brand logo: pin icon + wordmark. Same size, weight and colour on every screen (.logo in responder.css). */
export default function Logo() {
  return (
    <div className="logo">
      <svg className="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s7-6 7-11a7 7 0 10-14 0c0 5 7 11 7 11z" /><circle cx="12" cy="10" r="2.5" /></svg>
      DisasterEvac
    </div>
  );
}
