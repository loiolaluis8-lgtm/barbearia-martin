
import { supabase } from './supabase.js';

export async function carregarHorarios(data, servicoId) {

  if (!data || !servicoId) {
    return [];
  }

  const { data: horarios, error } = await supabase
    .rpc('horarios_disponiveis', {
      p_data: data,
      p_servico_id: Number(servicoId)
    });

  if (error) {
    console.error('Erro ao buscar horários:', error);
    throw error;
  }

  return (horarios || []).map(item =>
    item.horario.substring(0, 5)
  );
}
