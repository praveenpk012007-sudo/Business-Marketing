import React, { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { ArrowRight, BarChart3, CheckCircle2, MessageSquareText, ShieldCheck } from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase.ts';

export function SignInScreen() {
  const [signingIn, setSigningIn] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    setSigningIn(true);
    setError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to sign in right now.';
      if (msg.includes('popup-closed-by-user')) {
        setError('Sign-in popup was closed before completing. Please try again.');
      } else {
        setError(msg);
      }
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="w-full border-b border-slate-200 bg-white">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <span className="text-xl font-bold tracking-tight text-[#0B1F3B] whitespace-nowrap shrink-0">
            LeadSense
          </span>
          <span className="text-sm text-slate-500 hidden sm:inline whitespace-nowrap">
            Admissions &amp; Counselling Workspace
          </span>
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={signingIn}
            className="px-4 py-2 text-sm font-medium text-white bg-[#0B1F3B] hover:bg-blue-900 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            {signingIn ? 'Signing in...' : 'Sign in'}
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-6 py-12">
        <div className="max-w-5xl w-full grid lg:grid-cols-12 gap-10 items-stretch">
          <section className="lg:col-span-7 flex flex-col justify-center space-y-6">
            <div className="space-y-3">
              <p className="text-sm font-medium text-blue-800">
                Coaching Centre Lead Intelligence
              </p>
              <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 leading-tight [text-wrap:balance]">
                Know whom to contact today, why they matter, and what to say.
              </h1>
              <p className="text-base text-slate-600 leading-relaxed max-w-xl">
                LeadSense ranks prospective students using transparent logistic regression scoring
                and drafts review-ready follow-up messages in English, Tamil, or Tanglish based
                strictly on saved enquiry details.
              </p>
            </div>

            <div className="grid sm:grid-cols-3 gap-4 pt-2">
              <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1.5">
                <BarChart3 className="w-5 h-5 text-blue-800" />
                <h2 className="text-sm font-semibold text-slate-900">Ranked Daily Queue</h2>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Prioritizes leads by score and days since last contact with clear next steps.
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1.5">
                <MessageSquareText className="w-5 h-5 text-blue-800" />
                <h2 className="text-sm font-semibold text-slate-900">Multilingual Drafts</h2>
                <p className="text-xs text-slate-600 leading-relaxed">
                  English, Tamil, or Tanglish drafts grounded in saved notes — reviewed before sending.
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1.5">
                <ShieldCheck className="w-5 h-5 text-blue-800" />
                <h2 className="text-sm font-semibold text-slate-900">Private to Your Account</h2>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Verified Google sign-in and strict per-user database rules protect student enquiries.
                </p>
              </div>
            </div>
          </section>

          <section className="lg:col-span-5 bg-[#0B1F3B] text-white rounded-2xl p-8 flex flex-col justify-between space-y-8">
            <div className="space-y-4">
              <h2 className="text-xl font-semibold tracking-tight">
                Sign in to your staff workspace
              </h2>
              <p className="text-sm text-blue-100/90 leading-relaxed">
                Sign in with a verified Google account to manage leads, import CSV enquiries, run
                What-if score checks, and review follow-up drafts.
              </p>

              <ul className="space-y-2.5 pt-2 text-sm text-blue-100">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-blue-300 shrink-0 mt-0.5" />
                  <span>Transparent 0–100 scoring with top 3 explainable drivers</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-blue-300 shrink-0 mt-0.5" />
                  <span>8 sample coaching centre leads ready to explore after sign-in</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-blue-300 shrink-0 mt-0.5" />
                  <span>Zero invented fees, discounts, or dates in AI message drafts</span>
                </li>
              </ul>
            </div>

            <div className="space-y-3">
              {error && (
                <div
                  role="alert"
                  className="bg-red-950/60 border border-red-400/40 text-red-100 text-xs rounded-lg p-3"
                >
                  {error}
                </div>
              )}

              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={signingIn}
                className="w-full min-h-[44px] flex items-center justify-center gap-2.5 px-5 py-3 bg-white text-[#0B1F3B] hover:bg-blue-50 disabled:opacity-60 font-semibold text-sm rounded-xl transition-colors"
              >
                <span>{signingIn ? 'Connecting to Google...' : 'Continue with Google'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <p className="text-xs text-blue-200/80 text-center">
                Only signed-in users can view or modify their own leads.
              </p>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
