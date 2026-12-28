import { MessageSquare, Phone, ShieldCheck } from 'lucide-react';

interface AuthGateProps {
  onSignIn: () => Promise<void>;
  loading: boolean;
  error: string | null;
}

export function AuthGate({ onSignIn, loading, error }: AuthGateProps) {
  return (
    <div className="min-h-screen bg-[#0B141A] text-[#E9EDEF] flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-[#111B21] border border-[#222E35] p-7 space-y-6">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-[#00A884] text-[#0B141A] font-bold text-base flex items-center justify-center shrink-0">
            VC
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-[#E9EDEF]">Vortex SalesDesk</h1>
            <p className="text-xs text-[#8696A0]">Vortex Creativity · Varanasi</p>
          </div>
        </div>

        <p className="text-sm text-[#8696A0] leading-relaxed">
          Manage local business leads, draft natural Hinglish and Hindi WhatsApp replies, and close Hot calls in one private workspace.
        </p>

        <div className="space-y-2.5 text-xs text-[#E9EDEF]/90">
          <div className="flex items-center gap-2.5">
            <MessageSquare className="w-4 h-4 text-[#00A884] shrink-0" />
            <span>Hybrid Mode deep-links with editable AI drafts</span>
          </div>
          <div className="flex items-center gap-2.5">
            <Phone className="w-4 h-4 text-[#F25C54] shrink-0" />
            <span>Hot Call Queue with 1-tap dialing and call scripts</span>
          </div>
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-4 h-4 text-[#F59E0B] shrink-0" />
            <span>Private cloud database synced to your Google account</span>
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-[#F25C54]/40 bg-[#F25C54]/10 px-3.5 py-2.5 text-xs text-[#F25C54]">
            {error}
          </div>
        )}

        <button
          type="button"
          disabled={loading}
          onClick={() => void onSignIn()}
          className="min-h-[48px] w-full flex items-center justify-center gap-2 rounded-xl bg-[#00A884] text-[#0B141A] text-sm font-semibold hover:bg-[#06cf9c] disabled:opacity-50 transition-colors"
        >
          {loading ? 'Signing in...' : 'Continue with Google'}
        </button>
      </div>
    </div>
  );
}
