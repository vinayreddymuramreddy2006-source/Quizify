import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, FileQuestion, Sparkles } from 'lucide-react';
import Badge from '../components/Badge.jsx';
import Button from '../components/Button.jsx';
import Card from '../components/Card.jsx';

export default function NotFound() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-sm">
              <Sparkles className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="text-xl font-bold tracking-tight text-slate-900">
              QUIZIFY
            </span>
          </Link>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-16 sm:px-6">
        <Card padding="lg" className="w-full max-w-md text-center shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
            <FileQuestion className="h-7 w-7" aria-hidden="true" />
          </div>

          <div className="mt-5">
            <Badge variant="secondary" size="sm">
              Error 404
            </Badge>
          </div>

          <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900">
            Page not found
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-slate-600">
            Sorry, the page you are looking for does not exist or may have been moved.
          </p>

          <div className="mt-7 flex justify-center">
            <Button
              variant="primary"
              size="lg"
              leftIcon={ArrowLeft}
              onClick={() => navigate('/')}
            >
              Back to Home
            </Button>
          </div>
        </Card>
      </main>
    </div>
  );
}
