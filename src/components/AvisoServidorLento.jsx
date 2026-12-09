import { useEffect, useRef, useState } from "react";
import { Hourglass } from "lucide-react";

/**
 * Explica a espera quando o servidor demora a responder.
 *
 * O client.js dispara "gakki:servidor-lento" quando uma chamada passa de 4
 * segundos sem resposta e dispara de novo (detail: false) quando a última
 * pendente termina. O motivo mais comum é o Render gratuito acordando, que
 * leva de 30 a 60 segundos; sem este aviso a tela só parece travada.
 */
const ESPERA_ATE_ALERTAR_MS = 45000;

export default function AvisoServidorLento() {
  const [lento, setLento] = useState(false);
  const [demorandoMuito, setDemorandoMuito] = useState(false);
  const alarme = useRef(null);

  useEffect(() => {
    function aoMudar(evento) {
      clearTimeout(alarme.current);
      if (evento.detail === true) {
        setLento(true);
        alarme.current = setTimeout(() => setDemorandoMuito(true), ESPERA_ATE_ALERTAR_MS);
      } else {
        setLento(false);
        setDemorandoMuito(false);
      }
    }
    window.addEventListener("gakki:servidor-lento", aoMudar);
    return () => {
      window.removeEventListener("gakki:servidor-lento", aoMudar);
      clearTimeout(alarme.current);
    };
  }, []);

  if (!lento) return null;

  return (
    <div className="aviso-servidor" role="status" data-testid="aviso-servidor-lento">
      <div className="container">
        <Hourglass size={18} strokeWidth={1.8} aria-hidden="true" />
        <p>
          {demorandoMuito ? (
            <>
              <strong>Está demorando mais que o normal.</strong> Se nada mudar em instantes, recarregue a página.
            </>
          ) : (
            <>
              <strong>O servidor está acordando.</strong> Depois de um tempo sem uso ele leva até 1 minuto para
              responder. Aguarde: a página carrega sozinha.
            </>
          )}
        </p>
      </div>
    </div>
  );
}
