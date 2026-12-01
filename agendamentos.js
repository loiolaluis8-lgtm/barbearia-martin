
import { supabase } from './supabase.js';

export async function criarAgendamento({
  nome,
  telefone,
  servicoId,
  data,
  horario
}) {

  const nomeLimpo = String(nome || '').trim();

  const telefoneLimpo = String(telefone || '')
    .replace(/\D/g, '');

  if (nomeLimpo.length < 3 ||
      nomeLimpo.length > 100) {
    throw new Error('Informe um nome válido.');
  }

  if (![10, 11].includes(telefoneLimpo.length)) {
    throw new Error('Informe um telefone válido.');
  }

  if (!servicoId || !data || !horario) {
    throw new Error(
      'Selecione o serviço, a data e o horário.'
    );
  }

  const { data: reservaId, error } = await supabase
    .rpc('criar_agendamento', {
      p_nome: nomeLimpo,
      p_telefone: telefoneLimpo,
      p_servico_id: Number(servicoId),
      p_data: data,
      p_horario: horario
    });

  if (error) {

    console.error('Erro no agendamento:', error);

    if (/horario|reservado/i.test(error.message)) {
      throw new Error(
        'Horário indisponível. Escolha outro horário.'
      );
    }

    throw new Error(
      'Não foi possível concluir o agendamento.'
    );
  }

  return {
    sucesso: true,
    id: reservaId,
    mensagem: 'Agendamento confirmado!'
  };
}
