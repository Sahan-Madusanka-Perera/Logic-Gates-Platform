import { Link } from 'react-router';
import { useTitle } from '@/app/useTitle';
import { useSay } from '@/i18n';

export default function NotFoundPage() {
  const say = useSay();
  useTitle(say('Page not found', 'පිටුව හමු වුණේ නැත'));
  return (
    <div className="mx-auto max-w-xl px-4 py-16 text-center">
      <p className="font-mono text-5xl font-semibold text-ink-3">404</p>
      <h1 className="mt-3 font-display text-3xl">{say('This page outputs 0', 'මේ පිටුවේ ප්‍රතිදානය 0')}</h1>
      <p className="mt-2 text-ink-2">{say('We could not find that page. It may have moved, or the link may be mistyped.', 'ඒ පිටුව හමු වුණේ නැත. සබැඳිය වැරදි විය හැකිය.')}</p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link to="/" className="btn btn-primary">
          {say('Go home', 'මුල් පිටුවට')}
        </Link>
        <Link to="/learn" className="btn btn-secondary">
          {say('Learning path', 'පාඩම්')}
        </Link>
      </div>
    </div>
  );
}
