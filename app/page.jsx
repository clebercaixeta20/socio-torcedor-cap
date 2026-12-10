"use client";

import { useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase";

const supabase = getSupabase();

function money(cents) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format((Number(cents) || 0) / 100);
}

export default function HomePage() {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [plans, setPlans] = useState([]);
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [offers, setOffers] = useState([]);
  const [membership, setMembership] = useState(null);
  const [mode, setMode] = useState("login");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("notice");
  const [form, setForm] = useState({ full_name: "", cpf: "", phone: "", email: "", password: "" });
  const [nameDraft, setNameDraft] = useState("");
  const [savingName, setSavingName] = useState(false);
  const [adminPlans, setAdminPlans] = useState([]);
  const [planDraft, setPlanDraft] = useState({ name: "", description: "", price: "" });
  const [editingPlanId, setEditingPlanId] = useState(null);
  const [savingPlan, setSavingPlan] = useState(false);

  async function loadPublicData() {
    if (!supabase) return;
    const [planResult, offerResult] = await Promise.all([
      supabase.from("plans").select("id,name,description,monthly_price_cents").eq("active", true),
      supabase.from("offers").select("id,title,description,discount_type,discount_value,terms").eq("active", true)
    ]);
    if (!planResult.error) setPlans(planResult.data || []);
    if (!offerResult.error) setOffers(offerResult.data || []);
  }

  async function loadAccount(currentUser) {
    if (!supabase || !currentUser) return;
    const { data: profileData } = await supabase.from("profiles").select("full_name,cpf,phone,role,status").eq("id", currentUser.id).maybeSingle();
    const savedName = profileData?.full_name || currentUser.user_metadata?.full_name || "";
    setProfile({ ...(profileData || {}), full_name: savedName });
    setNameDraft(savedName);
    if (profileData?.role === "admin") {
      const { data: allPlans, error: allPlansError } = await supabase
        .from("plans")
        .select("id,name,description,monthly_price_cents,active")
        .order("name");
      if (!allPlansError) setAdminPlans(allPlans || []);
    }
    const { data: membershipData } = await supabase.from("memberships").select("id,status,starts_at,ends_at,plan_id").eq("member_id", currentUser.id).limit(1).maybeSingle();
    if (membershipData) {
      const { data: planData } = await supabase.from("plans").select("name,monthly_price_cents").eq("id", membershipData.plan_id).maybeSingle();
      setMembership({ ...membershipData, plan: planData || null });
    } else {
      setMembership(null);
    }
  }

  useEffect(() => {
    if (!supabase) return;
    loadPublicData();
    supabase.auth.getSession().then(({ data }) => {
      const current = data.session?.user || null;
      setUser(current);
      if (current) loadAccount(current);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      const current = session?.user || null;
      setUser(current);
      if (current) loadAccount(current);
      else {
        setProfile(null);
        setMembership(null);
      }
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  function updateField(event) {
    setForm((old) => ({ ...old, [event.target.name]: event.target.value }));
  }

  async function submitAuth(event) {
    event.preventDefault();
    if (!supabase) return;
    setBusy(true);
    setMessage("");
    if (mode === "signup") {
      const { data, error } = await supabase.auth.signUp({
        email: form.email.trim(),
        password: form.password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
          data: {
            full_name: form.full_name.trim(),
            cpf: form.cpf.trim(),
            phone: form.phone.trim()
          }
        }
      });
      if (error) {
        setMessageType("error");
        setMessage(error.message);
      } else if (!data.session) {
        setMessageType("success");
        setMessage("Cadastro iniciado! Confira seu e-mail para confirmar a conta e depois entre no sistema.");
        setMode("login");
      } else {
        setMessageType("success");
        setMessage("Cadastro realizado. Bem-vindo ao Sócio Torcedor CAP!");
      }
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email: form.email.trim(), password: form.password });
      if (error) {
        setMessageType("error");
        setMessage("Não foi possível entrar. Confira seu e-mail e sua senha.");
      } else {
        setMessageType("success");
        setMessage("Acesso realizado com sucesso.");
      }
    }
    setBusy(false);
  }

  async function resendConfirmation() {
    if (!supabase || !form.email.trim()) {
      setMessageType("error");
      setMessage("Digite seu e-mail no campo acima antes de solicitar a confirmação.");
      return;
    }
    setBusy(true);
    setMessage("");
    const { error } = await supabase.auth.resend({
      type: "signup",
      email: form.email.trim(),
      options: { emailRedirectTo: `${window.location.origin}/auth/callback` }
    });
    setMessageType(error ? "error" : "success");
    setMessage(error ? error.message : "Novo e-mail de confirmação solicitado. Confira sua caixa de entrada e o spam.");
    setBusy(false);
  }

  async function saveMemberName(event) {
    event.preventDefault();
    const cleanName = nameDraft.trim();
    if (!supabase || !cleanName) {
      setMessageType("error");
      setMessage("Informe seu nome completo.");
      return;
    }
    setSavingName(true);
    setMessage("");
    const { data, error } = await supabase.auth.updateUser({
      data: { full_name: cleanName }
    });
    if (error) {
      setMessageType("error");
      setMessage("Não foi possível salvar seu nome. Tente novamente.");
    } else {
      setProfile((old) => ({ ...(old || {}), full_name: data.user?.user_metadata?.full_name || cleanName }));
      setMessageType("success");
      setMessage("Seu nome foi atualizado com sucesso.");
    }
    setSavingName(false);
  }

  function startPlanEdit(plan) {
    setEditingPlanId(plan.id);
    setPlanDraft({
      name: plan.name || "",
      description: plan.description || "",
      price: String((Number(plan.monthly_price_cents) || 0) / 100).replace(".", ",")
    });
    setMessage("");
    document.getElementById("painel-admin")?.scrollIntoView({ behavior: "smooth" });
  }

  function resetPlanForm() {
    setEditingPlanId(null);
    setPlanDraft({ name: "", description: "", price: "" });
  }

  async function savePlan(event) {
    event.preventDefault();
    if (!supabase || role !== "admin") return;
    const cleanName = planDraft.name.trim();
    const priceNumber = Number(String(planDraft.price).replace(",", "."));
    if (!cleanName || !Number.isFinite(priceNumber) || priceNumber < 0) {
      setMessageType("error");
      setMessage("Informe o nome do plano e um preço válido.");
      return;
    }
    setSavingPlan(true);
    setMessage("");
    const slug = cleanName
  .toLowerCase()
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .replace(/[^a-z0-9]+/g, "-")
  .replace(/^-|-$/g, "");

const payload = {
  name: cleanName,
  slug,
  description: planDraft.description.trim(),
  monthly_price_cents: Math.round(priceNumber * 100)
};
    const result = editingPlanId
      ? await supabase.from("plans").update(payload).eq("id", editingPlanId)
      : await supabase.from("plans").insert({ ...payload, active: true });
    if (result.error) {
      setMessageType("error");
      setMessage("Não foi possível salvar o plano: " + result.error.message);
    } else {
      setMessageType("success");
      setMessage(editingPlanId ? "Plano atualizado com sucesso." : "Plano criado com sucesso.");
      resetPlanForm();
      const { data: allPlans } = await supabase.from("plans").select("id,name,description,monthly_price_cents,active").order("name");
      setAdminPlans(allPlans || []);
      await loadPublicData();
    }
    setSavingPlan(false);
  }

  async function togglePlan(plan) {
    if (!supabase || role !== "admin") return;
    const { error } = await supabase.from("plans").update({ active: !plan.active }).eq("id", plan.id);
    if (error) {
      setMessageType("error");
      setMessage("Não foi possível alterar o plano: " + error.message);
      return;
    }
    setMessageType("success");
    setMessage(plan.active ? "Plano desativado. Ele não aparecerá para os torcedores." : "Plano ativado e publicado.");
    const { data: allPlans } = await supabase.from("plans").select("id,name,description,monthly_price_cents,active").order("name");
    setAdminPlans(allPlans || []);
    await loadPublicData();
  }

  async function logout() {
    if (!supabase) return;
    await supabase.auth.signOut();
    setMessage("Você saiu da sua conta.");
    setMessageType("notice");
  }

  const role = profile?.role || "member";

  return (
    <main className="shell">
      <header className="topbar">
        <div className="brand">
          <div className="mark">CAP</div>
          <div>
            <h1>SÓCIO TORCEDOR CAP</h1>
            <p>Clube Atlético Patrocinense</p>
          </div>
        </div>
        <div className="top-actions">
          {user ? <button className="button secondary" onClick={logout}>Sair</button> : <button className="button" onClick={() => document.getElementById("acesso")?.scrollIntoView({ behavior: "smooth" })}>Entrar / Cadastrar</button>}
        </div>
      </header>

      <section className="hero">
        <div>
          <div className="eyebrow">Nossa paixão nos une</div>
          <h2>Juntos pelo CAP.<br />Sempre mais fortes.</h2>
          <p>Faça parte do programa Sócio Torcedor, acompanhe seus benefícios e fortaleça o Clube Atlético Patrocinense. Uma nova forma de estar ainda mais perto do nosso time.</p>
          <button className="button" onClick={() => document.getElementById(user ? "painel" : "acesso")?.scrollIntoView({ behavior: "smooth" })}>{user ? "Acessar minha área" : "Quero ser sócio"}</button>
        </div>
        <div className="hero-panel">
          <div className="eyebrow">Clube Atlético Patrocinense</div>
          <strong>O CAP é nossa paixão.</strong>
          <p>Este é o ambiente digital do torcedor. Cadastre-se para acompanhar sua conta e, quando os planos forem publicados pelo clube, escolher a modalidade de associação.</p>
          <div className="notice">Os valores e benefícios oficiais serão exibidos após validação e publicação pela administração do clube.</div>
        </div>
      </section>

      {!supabase && <div className="notice error">A conexão com o Supabase ainda não está configurada. Verifique as variáveis públicas na Vercel.</div>}
      {message && <div className={"notice " + (messageType === "success" ? "success" : messageType === "error" ? "error" : "")}>{message}</div>}

      {user ? (
        <section className="section" id="painel">
          <div className="dashboard-head">
            <div className="eyebrow">Área do torcedor</div>
            <h2>Olá, {profile?.full_name || user.user_metadata?.full_name || "Sócio torcedor"}</h2>
            <p>Bem-vindo à sua área do Sócio Torcedor CAP.</p>
          </div>
          <div className="card">
            <h3>Meu nome</h3>
            <p>Este é o nome que aparecerá na sua área de sócio.</p>
            <form onSubmit={saveMemberName}>
              <div className="field">
                <label>Nome completo</label>
                <input value={nameDraft} onChange={(event) => setNameDraft(event.target.value)} required maxLength={120} placeholder="Digite seu nome completo" />
              </div>
              <button className="button" type="submit" disabled={savingName || !nameDraft.trim()}>{savingName ? "Salvando..." : "Salvar meu nome"}</button>
            </form>
          </div>
{selectedPlan && !membership && (
  <div className="card" style={{ marginBottom: "20px" }}>
    <div className="eyebrow">Sua escolha</div>
    <h3>Plano selecionado: {selectedPlan.name}</h3>
    <div className="price">
      {money(selectedPlan.monthly_price_cents)}
      <span className="small"> / mês</span>
    </div>
    <p>{selectedPlan.description}</p>
    <p>
      Confira sua escolha. O próximo passo será confirmar a adesão
      e realizar o pagamento.
    </p>
    <button
      className="button secondary"
      type="button"
      onClick={() => {
        setSelectedPlan(null);
        document.getElementById("acesso")?.scrollIntoView({ behavior: "smooth" });
      }}
    >
      Escolher outro plano
    </button>
  </div>
)} 
          {selectedPlan && !membership && (
  <div className="card" style={{ marginBottom: "20px" }}>
    <div className="eyebrow">Sua escolha</div>
    <h3>Plano selecionado: {selectedPlan.name}</h3>
    <div className="price">
      {money(selectedPlan.monthly_price_cents)}
      <span className="small"> / mês</span>
    </div>
    <p>{selectedPlan.description}</p>
    <p>Confira sua escolha antes de continuar com a adesão.</p>
    <button
      className="button secondary"
      type="button"
      onClick={() => {
        setSelectedPlan(null);
        document.getElementById("acesso")?.scrollIntoView({ behavior: "smooth" });
      }}
    >
      Escolher outro plano
    </button>
  </div>
)}
          <div className="stats">
            <div className="stat"><span>Perfil</span><strong>{role === "admin" ? "Administrador" : role === "merchant" ? "Parceiro" : "Torcedor"}</strong></div>
            <div className="stat"><span>Status da conta</span><strong>{profile?.status || "Em cadastro"}</strong></div>
            <div className="stat"><span>Associação</span><strong>{membership ? membership.status : "Ainda não associado"}</strong></div>
          </div>
          <div className="section">
            <div className="section-head"><div><h3>Minha associação</h3><p>Informações da sua situação no programa.</p></div></div>
            <div className="card">
              {membership ? <><h4>{membership.plan?.name || "Plano do sócio"}</h4><p>Status: {membership.status}</p><p>Mensalidade: {membership.plan ? money(membership.plan.monthly_price_cents) : "Consulte a administração"}</p></> : <><h4>Você ainda não possui um plano ativo.</h4><p>Quando os planos oficiais forem publicados, você poderá escolher sua modalidade por aqui.</p></>}
            </div>
          </div>
          {(role === "merchant" || role === "admin") && <div className="section"><div className="section-head"><div><h3>Área do parceiro</h3><p>Espaço reservado para estabelecimentos parceiros.</p></div></div><div className="notice">Seu perfil possui acesso de parceiro. O cadastro de ofertas e a validação de benefícios serão liberados após a configuração das permissões de segurança.</div></div>}
          {role === "admin" && <div className="section" id="painel-admin">
            <div className="section-head"><div><h3>Painel administrativo</h3><p>Cadastre e mantenha os planos oficiais do Sócio Torcedor.</p></div></div>
            <div className="card">
              <h4>{editingPlanId ? "Editar plano" : "Criar novo plano"}</h4>
              <form onSubmit={savePlan}>
                <div className="field"><label>Nome do plano</label><input value={planDraft.name} onChange={(event) => setPlanDraft((old) => ({ ...old, name: event.target.value }))} required maxLength={80} placeholder="Ex.: Sócio Grená" /></div>
                <div className="field"><label>Descrição e benefícios</label><textarea value={planDraft.description} onChange={(event) => setPlanDraft((old) => ({ ...old, description: event.target.value }))} rows={3} maxLength={1000} placeholder="Descreva os benefícios deste plano" /></div>
                <div className="field"><label>Mensalidade (R$)</label><input inputMode="decimal" value={planDraft.price} onChange={(event) => setPlanDraft((old) => ({ ...old, price: event.target.value }))} required placeholder="Ex.: 49,90" /></div>
                <div className="top-actions"><button className="button" type="submit" disabled={savingPlan}>{savingPlan ? "Salvando..." : editingPlanId ? "Salvar alterações" : "Cadastrar plano"}</button>{editingPlanId && <button className="button secondary" type="button" onClick={resetPlanForm}>Cancelar edição</button>}</div>
              </form>
            </div>
            <div className="section">
              <div className="section-head"><div><h3>Planos cadastrados</h3><p>Planos inativos ficam ocultos para os torcedores.</p></div></div>
              {adminPlans.length ? <div className="list">{adminPlans.map((plan) => <div className="list-item" key={plan.id}>
                <strong>{plan.name} · {money(plan.monthly_price_cents)}</strong>
                <p>{plan.description || "Sem descrição."}</p>
                <p><b>{plan.active ? "Ativo — visível ao público" : "Inativo — oculto ao público"}</b></p>
                <div className="top-actions"><button className="button secondary" type="button" onClick={() => startPlanEdit(plan)}>Editar</button><button className="button secondary" type="button" onClick={() => togglePlan(plan)}>{plan.active ? "Desativar" : "Ativar"}</button></div>
              </div>)}</div> : <div className="notice">Nenhum plano cadastrado. Use o formulário acima para criar o primeiro.</div>}
            </div>
          </div>}
        </section>
      ) : (
        <section className="auth-wrap section" id="acesso">
          <div className="panel">
            <div className="section-head"><div><h3>Acesse sua conta</h3><p>Entre ou crie seu cadastro de torcedor.</p></div></div>
            <div className="tabs">
              <button className={"tab " + (mode === "login" ? "active" : "")} onClick={() => { setMode("login"); setMessage(""); }}>Entrar</button>
              <button className={"tab " + (mode === "signup" ? "active" : "")} onClick={() => { setMode("signup"); setMessage(""); }}>Criar cadastro</button>
            </div>
            <form onSubmit={submitAuth}>
              {mode === "signup" && <>
                <div className="field"><label>Nome completo</label><input name="full_name" value={form.full_name} onChange={updateField} required placeholder="Seu nome" /></div>
                <div className="field"><label>CPF (opcional nesta etapa)</label><input name="cpf" value={form.cpf} onChange={updateField} placeholder="000.000.000-00" /></div>
                <div className="field"><label>Telefone</label><input name="phone" value={form.phone} onChange={updateField} placeholder="(34) 99999-9999" /></div>
              </>}
              <div className="field"><label>E-mail</label><input type="email" name="email" value={form.email} onChange={updateField} required placeholder="voce@email.com" /></div>
              <div className="field"><label>Senha</label><input type="password" name="password" value={form.password} onChange={updateField} required minLength={6} placeholder="Mínimo de 6 caracteres" /></div>
              <button className="button full" type="submit" disabled={busy || !supabase}>{busy ? "Aguarde..." : mode === "signup" ? "Criar minha conta" : "Entrar"}</button>
            </form>
            {mode === "login" && <button className="button secondary full" type="button" onClick={resendConfirmation} disabled={busy || !supabase}>Reenviar e-mail de confirmação</button>}
            <p className="small">Se o cadastro exigir confirmação, você receberá um e-mail do Supabase. Seus dados são protegidos pelas regras de acesso do banco.</p>
          </div>
        </section>
      )}

      <section className="section">
        <div className="section-head"><div><h3>Planos de sócio</h3><p>Modalidades oficiais disponibilizadas pelo clube.</p></div></div>
       {plans.length ? (
  <div className="grid">
    {plans.map((plan) => (
      <article className="card" key={plan.id}>
        <h4>{plan.name}</h4>
        <p>{plan.description || "Benefícios definidos pelo clube."}</p>
        <div className="price">
          {money(plan.monthly_price_cents)}
          <span className="small"> / mês</span>
        </div>
        <button
          className="button full"
          type="button"
          onClick={() => {
            setSelectedPlan(plan);
            document.getElementById(user ? "painel" : "acesso")?.scrollIntoView({ behavior: "smooth" });
            if (!user) {
              setMessage("Plano " + plan.name + " selecionado! Entre ou crie sua conta para continuar.");
              setMessageType("notice");
            }
          }}
        >
          ASSINAR PLANO
        </button>
      </article>
    ))}
  </div>
) : (
  <div className="notice">
    Os planos ainda não foram publicados.
  </div>
)}
      </section>

      <section className="section">
        <div className="section-head"><div><h3>Parceiros e benefícios</h3><p>Vantagens oferecidas aos torcedores associados.</p></div></div>
        {offers.length ? <div className="grid">{offers.map((offer) => <article className="card" key={offer.id}><h4>{offer.title}</h4><p>{offer.description}</p>{offer.terms && <p className="small">{offer.terms}</p>}</article>)}</div> : <div className="notice">Os benefícios dos parceiros aparecerão aqui assim que forem cadastrados e aprovados.</div>}
      </section>

      <footer className="footer"><span>Sócio Torcedor CAP · Clube Atlético Patrocinense</span><span>Plataforma em implantação. Pagamentos e validação por QR Code ainda não estão ativos.</span></footer>
    </main>
  );
}
