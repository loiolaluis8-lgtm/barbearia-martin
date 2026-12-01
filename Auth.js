import { supabase } from './supabase.js';

// Entrar no sistema
export async function loginAdmin(email, senha) {

  const { data, error } = await supabase.auth
    .signInWithPassword({
      email: email.trim(),
      password: senha
    });

  if (error) {
    throw new Error('E-mail ou senha incorretos.');
  }

  return data.user;
}

// Verificar usuário autenticado
export async function verificarSessao() {

  const { data, error } = await supabase.auth
    .getUser();

  if (error || !data.user) {
    return null;
  }

  return data.user;
}

// Sair do sistema
export async function logoutAdmin() {

  const { error } = await supabase.auth.signOut();

  if (error) {
    throw new Error('Não foi possível sair.');
  }

  return true;
}

// Recuperar senha
export async function recuperarSenha(email) {

  const { error } = await supabase.auth
    .resetPasswordForEmail(email.trim(), {
      redirectTo:
        'https://barbearia-martin.pages.dev/redefinir-senha.html'
    });

  if (error) {
    throw new Error(
      'Não foi possível solicitar a recuperação.'
    );
  }

  return true;
}

// Atualizar senha
export async function atualizarSenha(senha) {

  if (senha.length < 8) {
    throw new Error(
      'A senha deve possuir pelo menos 8 caracteres.'
    );
  }

  const { error } = await supabase.auth.updateUser({
    password: senha
  });

  if (error) {
    throw new Error(
      'Não foi possível atualizar a senha. Verifique se o link ainda é válido.'
    );
  }

  return true;
}
