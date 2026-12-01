
import { supabase } from './supabase.js';

export async function carregarServicos() {

  const { data, error } = await supabase
    .from('servicos')
    .select('*')
    .eq('ativo', true)
    .order('nome', { ascending: true });

  if (error) {
    console.error('Erro ao carregar serviços:', error);
    throw error;
  }

  return data || [];
}
