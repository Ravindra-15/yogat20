// "Talk to our team" — quick enquiry form (Name, Email, Phone, Query).
// Goes to the admin Enquiry Desk like the other landing enquiries
// (POST /customer/enquiries, source "yogat20"). The server rate-limits and
// re-validates everything; this only gives fast, friendly feedback.
import { useState } from "react";
import { X, Loader2, MessageSquare, CheckCircle2 } from "lucide-react";
import toast from "react-hot-toast";
import CountryCodeSelect from "../common/CountryCodeSelect";
import { DEFAULT_COUNTRY } from "../../data/countries";
import { validatePhone } from "../../utils/validators";
import { submitEnquiry } from "../../services/customerEnquiryService";

const QUERY_MAX = 500;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// logged-in customer → pre-fill name + email
const storedUser = () => {
  try {
    return JSON.parse(localStorage.getItem("user") || sessionStorage.getItem("user") || "null") || {};
  } catch {
    return {};
  }
};

const inputCls =
  "w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-orange-400 disabled:bg-gray-50";

export default function TalkToTeamModal({ onClose }) {
  const me = storedUser();
  const [name, setName] = useState(me.fullName || "");
  const [email, setEmail] = useState(me.email || "");
  const [country, setCountry] = useState(DEFAULT_COUNTRY);
  const [phone, setPhone] = useState("");
  const [query, setQuery] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  const validate = () => {
    if (name.trim().length < 2) return "Please enter your name";
    if (!EMAIL_RE.test(email.trim())) return "Please enter a valid email address";
    const phoneErr = validatePhone(phone, country);
    if (phoneErr) return phoneErr;
    if (query.trim().length < 5) return "Please tell us a little about your query";
    return null;
  };

  const submit = async (e) => {
    e.preventDefault();
    if (sending) return;
    const err = validate();
    if (err) return toast.error(err);
    setSending(true);
    try {
      await submitEnquiry({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        phone: `+${country.dialCode} ${phone}`,
        message: query.trim(),
        source: "yogat20",
        type: "general",
      });
      setSent(true);
    } catch (e2) {
      toast.error(e2?.response?.data?.message || "Couldn't send your query. Please try again.");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[120] bg-black/50 flex items-center justify-center px-4 py-6" onClick={() => !sending && onClose?.()}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="talk-team-title"
        className="relative bg-white rounded-3xl w-full max-w-md p-6 sm:p-7 shadow-2xl max-h-full overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <button type="button" onClick={onClose} disabled={sending} aria-label="Close" className="absolute top-5 right-5 text-gray-400 hover:text-gray-600">
          <X size={20} />
        </button>

        {sent ? (
          <div className="text-center py-6">
            <div className="w-14 h-14 rounded-full bg-green-50 text-green-500 flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 size={28} />
            </div>
            <h2 className="text-xl font-bold text-gray-900 mb-2">Thanks, we got your query!</h2>
            <p className="text-sm text-gray-600 leading-relaxed mb-6">Our team will get back to you by email or phone soon.</p>
            <button type="button" onClick={onClose} className="w-full py-3 rounded-full text-sm font-semibold text-white bg-orange-500 hover:bg-orange-600 transition-colors">
              Done
            </button>
          </div>
        ) : (
          <>
            <div className="w-14 h-14 rounded-full bg-orange-50 text-orange-500 flex items-center justify-center mx-auto mb-4">
              <MessageSquare size={26} />
            </div>
            <h2 id="talk-team-title" className="text-xl font-bold text-gray-900 mb-1 text-center">Talk to our team</h2>
            <p className="text-sm text-gray-600 text-center mb-5">Share a few details and we'll get back to you.</p>

            <form onSubmit={submit} className="space-y-3" noValidate>
              <div>
                <label htmlFor="ttt-name" className="block text-xs font-medium text-gray-600 mb-1">Name <span className="text-red-500">*</span></label>
                <input id="ttt-name" value={name} onChange={(e) => setName(e.target.value.slice(0, 60))} disabled={sending} className={inputCls} placeholder="Your name" autoComplete="name" />
              </div>
              <div>
                <label htmlFor="ttt-email" className="block text-xs font-medium text-gray-600 mb-1">Email <span className="text-red-500">*</span></label>
                <input id="ttt-email" type="email" value={email} onChange={(e) => setEmail(e.target.value.slice(0, 254))} disabled={sending} className={inputCls} placeholder="you@example.com" autoComplete="email" />
              </div>
              <div>
                <label htmlFor="ttt-phone" className="block text-xs font-medium text-gray-600 mb-1">Phone Number <span className="text-red-500">*</span></label>
                <div className="flex w-full gap-2">
                  <CountryCodeSelect
                    value={country}
                    onChange={(c) => {
                      setCountry(c);
                      setPhone((p) => p.slice(0, c.max));
                    }}
                  />
                  <input
                    id="ttt-phone"
                    type="tel"
                    inputMode="numeric"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, country.max))}
                    disabled={sending}
                    className={inputCls}
                    placeholder="Phone number"
                    autoComplete="tel-national"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="ttt-query" className="block text-xs font-medium text-gray-600 mb-1">Query <span className="text-red-500">*</span></label>
                <textarea
                  id="ttt-query"
                  rows={4}
                  value={query}
                  onChange={(e) => setQuery(e.target.value.slice(0, QUERY_MAX))}
                  disabled={sending}
                  className={`${inputCls} resize-none`}
                  placeholder="How can we help you?"
                />
                <p className="text-[11px] text-gray-400 text-right">{query.length}/{QUERY_MAX}</p>
              </div>
              <button
                type="submit"
                disabled={sending}
                className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-full text-sm font-semibold text-white bg-orange-500 hover:bg-orange-600 transition-colors disabled:opacity-60"
              >
                {sending && <Loader2 size={16} className="animate-spin" />}
                Send
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
