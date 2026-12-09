"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getSupabase } from "@/lib/supabase";

export default function AuthCallbackPage() {
  const router = useRouter();
  const [message, setMessage] = useState("Confirmando seu e-mail...");

  useEffect(() => {
    let active = true;
    async function confirmEmail() {
      const supabase = getSupabase();
      if (!supabase) {
        setMessage("Não foi possível conectar ao sistema. Tente novamente mais tarde.");
        return;
      }
      const params = new URLSearchParams(window.location.search);
      const code = params.get("code");
      const tokenHash = params.get("token_hash");
      const type = params.get("type");
      let error = null;
      if (code) {
        const result = await supabase.auth.exchangeCodeForSession(code);
        error = result.error;
      } else if (tokenHash && type) {
        const result = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
        error = result.error;
      } else {
        error = new Error("O link está incompleto ou já foi utilizado. Solicite um novo e-mail de confirmação.");
      }
      if (!active) return;
      if (error) {
        setMessage(error.message || "Não foi possível confirmar o e-mail. Solicite um novo link.");
      } else {
        setMessage("E-mail confirmado com sucesso! Redirecionando para sua área...");
        window.setTimeout(() => router.replace("/"), 1200);
      }
    }
    confirmEmail();
    return () => { active = false; };
  }, [router]);

  return (
    <main className="shell">
      <section className="section auth-wrap">
        <div className="panel">
          <div className="eyebrow">Sócio Torcedor CAP</div>
          <h2>Confirmação de e-mail</h2>
          <p>{message}</p>
          <p className="small">Se o link já tiver expirado ou sido usado, volte à página inicial e solicite uma nova confirmação.</p>
        </div>
      </section>
    </main>
  );
}
