
import React, { useEffect, useState } from "react";
import { toast } from "react-hot-toast";
import { signIn } from "../controllers/auth.controller";
import { Link, useNavigate } from "react-router-dom";
import { isRestroUserAuthenticated } from "../helpers/AuthStatus";
import {
  getUserDetailsInLocalStorage,
  saveUserDetailsInLocalStorage,
} from "../helpers/UserDetails";
import { SCOPES } from "../config/scopes";
import {
  IconArrowUpRight,
  IconEye,
  IconEyeOff,
  IconLock,
  IconMail,
  IconShieldCheck,
} from "@tabler/icons-react";

export default function LoginPage() {
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // REDIRECCIÓN SI EL USUARIO YA ESTÁ AUTENTICADO
  useEffect(() => {
    if (!isRestroUserAuthenticated()) return;

    const user = getUserDetailsInLocalStorage();
    if (!user) return;

    const { role, scope = "" } = user;

    if (role === "superadmin") {
      navigate("/superadmin/dashboard/home", { replace: true });
      return;
    }

    if (
      role === "admin" ||
      scope.split(",").includes(SCOPES.DASHBOARD)
    ) {
      navigate("/dashboard/home", { replace: true });
      return;
    }

    navigate("/dashboard/profile", { replace: true });
  }, [navigate]);

  // INICIO DE SESIÓN
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (isSubmitting) return;

    const username = email.trim();

    if (!username) {
      toast.error("Introduce tu correo electrónico.");
      return;
    }

    if (!password) {
      toast.error("Introduce tu contraseña.");
      return;
    }

    setIsSubmitting(true);

    const toastId = toast.loading("Verificando tus credenciales...");

    try {
      const res = await signIn(username, password);

      if (res?.status !== 200 || !res?.data?.user) {
        toast.dismiss(toastId);

        toast.error(
          res?.data?.message || "No se ha podido iniciar sesión."
        );

        return;
      }

      const result = res.data.user;

      const user = {
        ...result,
        planFeautures: result.features
          ? JSON.parse(result.features)
          : null,
        features_description: result.features_description
          ? JSON.parse(result.features_description)
          : null,
      };

      saveUserDetailsInLocalStorage(user);

      toast.dismiss(toastId);
      toast.success("Sesión iniciada correctamente.");

      const { role, scope = "" } = user;

      if (role === "superadmin") {
        navigate("/superadmin/dashboard/home", { replace: true });
        return;
      }

      if (
        role === "admin" ||
        scope.split(",").includes(SCOPES.DASHBOARD)
      ) {
        navigate("/dashboard/home", { replace: true });
        return;
      }

      navigate("/dashboard/profile", { replace: true });
    } catch (error) {
      console.error("Error al iniciar sesión:", error);

      toast.dismiss(toastId);

      toast.error(
        error?.response?.data?.message ||
        "No se ha podido iniciar sesión. Comprueba tus datos."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="mystra-login relative flex min-h-[100svh] w-full items-center justify-center overflow-x-hidden bg-[#090909] px-4 py-8 text-white selection:bg-[#a51f2b]/40 sm:px-6">

      {/* FONDO MINIMALISTA */}
      <div className="pointer-events-none absolute inset-0">
        <div
          className="absolute inset-0 opacity-[0.018]"
          style={{
            backgroundImage:
              "linear-gradient(to right,#fff 1px,transparent 1px),linear-gradient(to bottom,#fff 1px,transparent 1px)",
            backgroundSize: "80px 80px",
          }}
        />

        <div className="absolute left-1/2 top-0 h-px w-[min(700px,80vw)] -translate-x-1/2 bg-white/[0.10]" />

        <div className="absolute bottom-0 left-0 right-0 h-px bg-white/[0.04]" />
      </div>

      {/* CONTENIDO CENTRADO */}
      <div className="relative z-10 flex w-full max-w-[440px] flex-col items-center">

        {/* IDENTIDAD MYSTRA POS */}
        <div className="mb-9 flex flex-col items-center text-center">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-white/[0.12] bg-white/[0.045] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
            <span className="text-xl font-black tracking-[-0.13em]">
              M<span className="text-[#a51f2b]">.</span>
            </span>
          </div>

          <p className="text-sm font-bold tracking-[0.32em]">
            MYSTRA POS
          </p>

          <p className="mt-1.5 text-[9px] uppercase tracking-[0.2em] text-white/35">
            Sistema de gestión para hostelería
          </p>
        </div>

        {/* TARJETA LIQUID GLASS */}
        <section className="login-glass relative w-full overflow-hidden rounded-[26px] border border-white/[0.12] bg-[#151515]/75 p-6 shadow-[0_30px_90px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.09)] backdrop-blur-2xl sm:rounded-[30px] sm:p-9">

          {/* REFLEJO SUPERIOR */}
          <div className="pointer-events-none absolute left-8 right-8 top-0 h-px bg-white/[0.16]" />

          <div className="relative">

            {/* CABECERA */}
            <div className="mb-9 text-center">
              <div className="mx-auto mb-6 flex h-11 w-11 items-center justify-center rounded-xl border border-white/[0.10] bg-white/[0.045]">
                <IconLock
                  size={20}
                  stroke={1.5}
                  className="text-white/70"
                />
              </div>

              <span className="text-[10px] font-semibold uppercase tracking-[0.23em] text-white/40">
                ÁREA DE CLIENTES
              </span>

              <h1 className="mt-3 text-3xl font-semibold tracking-[-0.065em] sm:text-[2.4rem]">
                Bienvenido<span className="text-[#a51f2b]">.</span>
              </h1>

              <p className="mt-2 text-sm text-white/40">
                Accede a tu espacio de MYSTRA POS.
              </p>
            </div>

            {/* FORMULARIO */}
            <form onSubmit={handleSubmit} className="space-y-5">

              {/* CORREO ELECTRÓNICO */}
              <div>
                <label
                  htmlFor="username"
                  className="mb-2.5 block text-[11px] font-medium text-white/65"
                >
                  Correo electrónico
                </label>

                <div className="login-field flex h-[54px] items-center rounded-xl border border-white/[0.10] bg-black/25 transition-all duration-200 focus-within:border-white/30 focus-within:bg-black/40 focus-within:shadow-[0_0_0_3px_rgba(255,255,255,0.035)]">
                  <IconMail
                    size={18}
                    stroke={1.5}
                    className="ml-4 shrink-0 text-white/35 transition-colors"
                  />

                  <input
                    type="email"
                    id="username"
                    name="username"
                    autoComplete="username"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nombre@restaurante.com"
                    disabled={isSubmitting}
                    className="h-full min-w-0 flex-1 bg-transparent px-3 text-sm text-white outline-none placeholder:text-white/20 disabled:opacity-50"
                  />
                </div>
              </div>

              {/* CONTRASEÑA */}
              <div>
                <div className="mb-2.5 flex items-center justify-between gap-3">
                  <label
                    htmlFor="password"
                    className="text-[11px] font-medium text-white/65"
                  >
                    Contraseña
                  </label>

                  <Link
                    to="/forgot-password"
                    className="shrink-0 text-[11px] text-white/40 transition-colors hover:text-white"
                  >
                    ¿Has olvidado tu contraseña?
                  </Link>
                </div>

                <div className="login-field flex h-[54px] items-center rounded-xl border border-white/[0.10] bg-black/25 transition-all duration-200 focus-within:border-white/30 focus-within:bg-black/40 focus-within:shadow-[0_0_0_3px_rgba(255,255,255,0.035)]">
                  <IconLock
                    size={18}
                    stroke={1.5}
                    className="ml-4 shrink-0 text-white/35 transition-colors"
                  />

                  <input
                    type={showPassword ? "text" : "password"}
                    id="password"
                    name="password"
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Tu contraseña"
                    disabled={isSubmitting}
                    className="h-full min-w-0 flex-1 bg-transparent px-3 text-sm text-white outline-none placeholder:text-white/20 disabled:opacity-50"
                  />

                  <button
                    type="button"
                    onClick={() => setShowPassword((value) => !value)}
                    aria-label={
                      showPassword
                        ? "Ocultar contraseña"
                        : "Mostrar contraseña"
                    }
                    className="mr-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-white/35 transition hover:bg-white/[0.07] hover:text-white"
                  >
                    {showPassword ? (
                      <IconEyeOff size={18} stroke={1.5} />
                    ) : (
                      <IconEye size={18} stroke={1.5} />
                    )}
                  </button>
                </div>
              </div>

              {/* BOTÓN DE ACCESO */}
              <button
                type="submit"
                disabled={isSubmitting}
                className="login-button group mt-3 flex h-[54px] w-full items-center justify-center gap-3 rounded-xl border border-[#a51f2b]/50 bg-[#a51f2b] px-5 text-sm font-semibold text-white transition-all duration-200 hover:border-[#bd3540] hover:bg-[#bd3540] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <span>
                  {isSubmitting ? "Accediendo..." : "Entrar en mi cuenta"}
                </span>

                {isSubmitting ? (
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                ) : (
                  <IconArrowUpRight
                    size={18}
                    className="transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                  />
                )}
              </button>
            </form>

            {/* REGISTRO */}
            <div className="my-7 flex items-center gap-3">
              <div className="h-px flex-1 bg-white/[0.09]" />

              <span className="text-[9px] uppercase tracking-[0.16em] text-white/30">
                ¿Todavía no tienes cuenta?
              </span>

              <div className="h-px flex-1 bg-white/[0.09]" />
            </div>

            <Link
              to="/register"
              className="flex h-[51px] w-full items-center justify-center rounded-xl border border-white/[0.12] bg-white/[0.035] text-sm font-medium text-white/75 transition-all duration-200 hover:border-white/25 hover:bg-white/[0.07] hover:text-white active:scale-[0.99]"
            >
              Crear una cuenta
            </Link>

            {/* SEGURIDAD */}
            <div className="mt-8 flex items-center justify-center gap-2">
              <IconShieldCheck
                size={14}
                stroke={1.5}
                className="text-white/30"
              />

              <p className="text-center text-[10px] text-white/35">
                Tu información está protegida.
              </p>
            </div>
          </div>
        </section>

        {/* PIE DE PÁGINA */}
        <footer className="mt-6 flex w-full flex-wrap items-center justify-between gap-3 px-1 text-[9px] text-white/30">
          <span>
            © {new Date().getFullYear()} MYSTRA POS
          </span>

          <span className="tracking-[0.14em]">
            SISTEMA DE GESTIÓN PARA HOSTELERÍA
          </span>
        </footer>
      </div>

      {/* ANIMACIONES Y RESPONSIVE */}
      <style>{`
        @keyframes loginAppear {
          from {
            opacity: 0;
            transform: translateY(12px);
          }

          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        .login-glass {
          animation: loginAppear 600ms cubic-bezier(.2,.7,.2,1) both;
          -webkit-backdrop-filter: blur(28px);
        }

        .login-field:focus-within svg {
          color: rgba(255,255,255,.75);
        }

        @media (max-width: 380px) {
          .login-glass {
            padding: 20px;
          }
        }

        @media (max-height: 700px) {
          .mystra-login {
            align-items: flex-start;
            padding-top: 24px;
            padding-bottom: 24px;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .login-glass {
            animation: none !important;
          }

          .login-field,
          .login-button,
          .login-button * {
            transition: none !important;
          }
        }
      `}</style>
    </main>
  );
}
