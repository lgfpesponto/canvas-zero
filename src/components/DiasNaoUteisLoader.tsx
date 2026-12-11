import { useDiasNaoUteis } from '@/hooks/useDiasNaoUteis';

/** Mantém os dias não úteis carregados para o cálculo de prazo em todo o portal. */
const DiasNaoUteisLoader = () => {
  useDiasNaoUteis();
  return null;
};

export default DiasNaoUteisLoader;
