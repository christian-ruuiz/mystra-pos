
import React, { useEffect, useState } from "react";
import { toast } from "react-hot-toast";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";

import { isRestroUserAuthenticated } from "../../helpers/AuthStatus";
import {
  getUserDetailsInLocalStorage,
  saveUserDetailsInLocalStorage,
} from "../../helpers/UserDetails";
import { signIn } from "../../controllers/superadmin.controller";

export default function SuperAdminLoginPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [focusedField, setFocusedField] = useState("");

  useEffect(() => {
    const authenticated = isRestroUserAuthenticated();

    if (authenticated) {
      const user = getUserDetailsInLocalStorage();

      if (user?.role === "superadmin") {
        navigate("/superadmin/dashboard/home", { replace: true });
      }
    }
  }, [navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (loading) return;

    const username = e.target.username.value.trim();
    const password = e.target.password.value;

    if (!username) {
      e.target.username.focus();
      toast.error(t("superadmin_login.username_error"));
      return;
    }

    if (!password) {
      e.target.password.focus();
      toast.error(t("superadmin_login.password_error"));
      return;
    }

    setLoading(true);
    const toastId = toast.loading(t("superadmin_login.loading_message"));

    try {
      const res = await signIn(username, password);

      if (res.status === 200) {
        const user = res.data.user;

        saveUserDetailsInLocalStorage(user);

        toast.success(t("superadmin_login.success_message"), {
          id: toastId,
        });

        if (user?.role === "superadmin") {
          navigate("/superadmin/dashboard/home", {
            replace: true,
          });
        } else {
          toast.error("Esta cuenta no tiene permisos de superadministrador.");
        }

        return;
      }

      toast.error(
        res.data?.message || t("superadmin_login.error_message"),
        { id: toastId }
      );
    } catch (error) {
      console.error("MYSTRA authentication error:", error);

      toast.error(
        error?.response?.data?.message ||
          t("superadmin_login.error_message"),
        { id: toastId }
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#080808] text-white selection:bg-[#a51f2b]/40">

      {/* Background atmosphere */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_75%_45%,rgba(120,20,30,0.10),transparent_45%)]" />

        <div className="absolute -top-60 -right-40 h-[600px] w-[600px] rounded-full border border-white/[0.035]" />

        <div className="absolute -top-40 -right-20 h-[440px] w-[440px] rounded-full border border-white/[0.035]" />

        <div className="absolute -bottom-80 -left-40 h-[650px] w-[650px] rounded-full border border-white/[0.025]" />

        <div className="absolute inset-0 opacity-[0.025] [background-image:linear-gradient(rgba(255,255,255,0.4)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.4)_1px,transparent_1px)] [background-size:80px_80px]" />

        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-black/50" />
      </div>

      {/* Header */}
      <header className="relative z-10 flex items-center justify-between px-6 py-6 sm:px-10 lg:px-16">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/[0.045]">
            <span className="text-xl font-black tracking-tighter">M</span>
          </div>

          <div className="flex flex-col">
            <span className="text-sm font-bold tracking-[0.28em]">
              MYSTRA
            </span>
            <span className="text-[9px] uppercase tracking-[0.22em] text-white/35">
              Point of sale
            </span>
          </div>
        </div>

        <div className="hidden items-center gap-2 sm:flex">
          <span className="h-1.5 w-1.5 rounded-full bg-[#a51f2b] shadow-[0_0_10px_rgba(165,31,43,0.8)]" />
          <span className="text-[10px] uppercase tracking-[0.2em] text-white/40">
            Private access
          </span>
        </div>
      </header>

      {/* Main */}
      <section className="relative z-10 mx-auto flex min-h-[calc(100vh-90px)] max-w-7xl items-center justify-center px-5 pb-20 pt-8 lg:px-12">

        <div className="grid w-full max-w-5xl items-center gap-16 lg:grid-cols-[1fr_430px] lg:gap-24">

          {/* Editorial section */}
          <div className="hidden lg:block">
            <div className="mb-8 flex items-center gap-3">
              <span className="h-px w-10 bg-[#a51f2b]" />
              <span className="text-[10px] font-semibold uppercase tracking-[0.3em] text-white/45">
                Control your ecosystem
              </span>
            </div>

            <h1 className="max-w-xl text-6xl font-semibold leading-[1.05] tracking-[-0.065em] xl:text-7xl">
              Everything
              <br />
              under
              <br />
              <span className="text-white/35">control.</span>
            </h1>

            <p className="mt-8 max-w-sm text-sm leading-7 text-white/40">
              Your operations. Your intelligence. Your ecosystem.
              A single space to manage everything that matters.
            </p>

            <div className="mt-14 flex items-center gap-5">
              <div className="h-px w-12 bg-white/15" />
              <span className="text-[10px] uppercase tracking-[0.25em] text-white/25">
                MYSTRA / MANAGEMENT SYSTEM
              </span>
            </div>
          </div>

          {/* Login card */}
          <div className="w-full max-w-[430px] justify-self-center">

            <div className="mb-8 lg:hidden">
              <div className="mb-5 text-[10px] uppercase tracking-[0.28em] text-white/35">
                MYSTRA / PRIVATE AREA
              </div>

              <h1 className="text-4xl font-semibold tracking-[-0.055em]">
                Welcome back<span className="text-[#a51f2b]">.</span>
              </h1>
            </div>

            <div className="relative overflow-hidden rounded-[28px] border border-white/[0.09] bg-[#111111]/85 p-7 shadow-[0_30px_100px_rgba(0,0,0,0.55)] backdrop-blur-2xl sm:p-9">

              <div className="absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-white/25 to-transparent" />

              <div className="mb-9 flex items-start justify-between">
                <div>
                  <div className="mb-2 text-[10px] font-medium uppercase tracking-[0.24em] text-white/35">
                    Authentication
                  </div>

                  <h2 className="text-2xl font-semibold tracking-[-0.045em]">
                    {t("superadmin_login.login")}
                    <span className="text-[#a51f2b]">.</span>
                  </h2>

                  <p className="mt-2 text-xs text-white/40">
                    Access your management console.
                  </p>
                </div>

                <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04]">
                  <span className="text-lg font-black tracking-tighter">M</span>
                </div>
              </div>

              <form onSubmit={handleSubmit} className="space-y-5">

                {/* Email */}
                <div>
                  <label
                    htmlFor="username"
                    className="mb-2 block text-[11px] font-medium tracking-wide text-white/55"
                  >
                    {t("superadmin_login.email_label")}
                  </label>

                  <div className={`flex items-center rounded-xl border bg-white/[0.035] transition-all duration-200 ${
                    focusedField === "username"
                      ? "border-white/30 bg-white/[0.055] shadow-[0_0_0_3px_rgba(255,255,255,0.035)]"
                      : "border-white/[0.08] hover:border-white/15"
                  }`}>
                    <input
                      type="email"
                      id="username"
                      name="username"
                      required
                      autoComplete="username"
                      placeholder={t("superadmin_login.email_placeholder")}
                      onFocus={() => setFocusedField("username")}
                      onBlur={() => setFocusedField("")}
                      className="w-full bg-transparent px-4 py-4 text-sm text-white outline-none placeholder:text-white/20"
                    />
                  </div>
                </div>

                {/* Password */}
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <label
                      htmlFor="password"
                      className="text-[11px] font-medium tracking-wide text-white/55"
                    >
                      {t("superadmin_login.password_label")}
                    </label>
                  </div>

                  <div className={`flex items-center rounded-xl border bg-white/[0.035] transition-all duration-200 ${
                    focusedField === "password"
                      ? "border-white/30 bg-white/[0.055] shadow-[0_0_0_3px_rgba(255,255,255,0.035)]"
                      : "border-white/[0.08] hover:border-white/15"
                  }`}>
                    <input
                      type={showPassword ? "text" : "password"}
                      id="password"
                      name="password"
                      required
                      autoComplete="current-password"
                      placeholder={t("superadmin_login.password_placeholder")}
                      onFocus={() => setFocusedField("password")}
                      onBlur={() => setFocusedField("")}
                      className="w-full bg-transparent px-4 py-4 text-sm text-white outline-none placeholder:text-white/20"
                    />

                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="mr-3 shrink-0 rounded-lg px-2 py-1 text-[10px] uppercase tracking-wider text-white/35 transition hover:text-white/80"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                    >
                      {showPassword ? "Hide" : "Show"}
                    </button>
                  </div>
                </div>

                {/* Submit */}
                <button
                  type="submit"
                  disabled={loading}
                  className="group relative mt-3 flex w-full items-center justify-center overflow-hidden rounded-xl bg-white px-5 py-4 text-xs font-bold uppercase tracking-[0.18em] text-black transition-all duration-300 hover:bg-[#f1eeee] hover:shadow-[0_8px_35px_rgba(255,255,255,0.08)] active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <span className="relative z-10 flex items-center gap-3">
                    {loading ? "Authenticating..." : t("superadmin_login.login_button")}
                    {!loading && (
                      <span className="text-[#a51f2b] transition-transform duration-300 group-hover:translate-x-1">
                        →
                      </span>
                    )}
                  </span>
                </button>

              </form>

              <div className="mt-8 flex items-center gap-3">
                <div className="h-px flex-1 bg-white/[0.07]" />
                <span className="text-[9px] uppercase tracking-[0.18em] text-white/25">
                  Secure environment
                </span>
                <div className="h-px flex-1 bg-white/[0.07]" />
              </div>

              <div className="mt-5 flex items-center justify-center gap-2 text-[10px] text-white/30">
                <span className="h-1.5 w-1.5 rounded-full bg-[#a51f2b]" />
                Authorized personnel only
              </div>
            </div>

            <div className="mt-6 flex items-center justify-between px-2 text-[9px] uppercase tracking-[0.17em] text-white/25">
              <span>© {new Date().getFullYear()} MYSTRA</span>
              <span>Built for control.</span>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
