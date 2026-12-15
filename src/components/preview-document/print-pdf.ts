export function printPdf(url: string, title: string) {
  const frame = document.createElement('iframe');
  frame.title = title;
  frame.tabIndex = -1;
  frame.setAttribute('aria-hidden', 'true');
  frame.style.cssText = 'position:fixed;width:1px;height:1px;left:-10000px;border:0';
  frame.onload = () => {
    frame.contentWindow?.focus();
    frame.contentWindow?.print();
  };
  frame.src = url;

  // Embedded PDF viewers do not consistently send afterprint to the parent.
  const cleanupTimer = window.setTimeout(cleanup, 300_000);
  window.addEventListener('afterprint', cleanup, { once: true });
  document.body.appendChild(frame);

  function cleanup() {
    window.clearTimeout(cleanupTimer);
    window.removeEventListener('afterprint', cleanup);
    frame.remove();
  }
}
