# ZENNVY

Plataforma de fitness, nutrição e performance (corrida/caminhada com GPS, diário alimentar, hidratação, evolução corporal, catálogo de alimentos, receitas e Zennvy AI com Gemini).

Há **duas formas de rodar**, que compartilham o mesmo domínio testado (`src/modules`):

| | App standalone (APK) | Web (Next.js + Supabase) |
|---|---|---|
| Dados | **No aparelho** (IndexedDB), sem servidor | PostgreSQL com RLS (Supabase) |
| Código | `mobile/` + Capacitor (`android/`) | `src/app`, `supabase/` |
| Rodar | `npm run mobile:dev` | `npm run dev` (precisa de `.env.local`) |

## APK (standalone)
```bash
npm i
echo "VITE_GEMINI_API_KEY=..." >> .env.local   # opcional: ou informe a chave em Configurações no app
npm run mobile:apk                              # requer JDK 21 + Android SDK (ANDROID_HOME)
# saída: android/app/build/outputs/apk/debug/app-debug.apk
```
Ou use o workflow **Build APK (ZENNVY)** no GitHub Actions (artefato `zennvy-debug-apk`).

> O APK é *debug* (assinado com a chave de debug) — para teste/sideload. Para a Play Store gere um build *release* com keystore própria. A chave do Gemini embutida no APK pode ser extraída: use só chave de teste.

## Dados e fontes
- Catálogo: Open Food Facts (ODbL), 851 produtos reais validados no app; `npm run import:off` (API ou `--from-dump`) amplia o catálogo. Nada é inventado: dados que não passam nos portões de qualidade são rejeitados.
- Receitas: nutrição **calculada** do catálogo (`npm run validate:recipes`). Hoje há 8 receitas-semente; a meta de 2.000 depende de importar fontes legítimas e de revisão (ver pipeline em `scripts/import-recipes.ts`).
- GPS: filtros de precisão/saltos, suavização Kalman, elevação por histerese + DEM (Open-Meteo). Calorias: ACSM (estimativa).

## Limitações atuais
- GPS no APK **não continua com a tela bloqueada** (precisa de serviço em primeiro plano nativo — próximo passo).
- Receitas sem fotos; 8 receitas; catálogo de 851 produtos (meta: 5.000 e 2.000).
- Versão web exige Supabase configurado (`supabase/migrations`, `.env.example`).
