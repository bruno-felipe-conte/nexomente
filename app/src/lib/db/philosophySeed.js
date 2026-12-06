/**
 * Pacote de conteúdo real de estudo sobre 20 Filósofos (Notas, Flashcards, Dojo & Grafo).
 * Projetado para testes completos no app sem sobrescrever registros existentes (INSERT OR IGNORE).
 */

export const PHILOSOPHY_SEED_FLAG = 'nexomente_seed_filosofos_v1';

export const PHILOSOPHY_FOLDERS = [
  { id: 'pasta_filosofia_antiga', nome: 'Filosofia Antiga & Helenística', parent_id: 'pasta_raiz', cor: '#B45309', icone: 'columns' },
  { id: 'pasta_filosofia_medieval', nome: 'Filosofia Medieval & Moderna', parent_id: 'pasta_raiz', cor: '#0F766E', icone: 'compass' },
  { id: 'pasta_filosofia_contemp', nome: 'Iluminismo & Século XIX', parent_id: 'pasta_raiz', cor: '#6D28D9', icone: 'sparkles' },
];

export const PHILOSOPHY_MATERIAS = [
  { id: 'mat_filo_antiga', nome: 'Filosofia Antiga', cor: '#B45309', icone: 'landmark', meta_horas: 12 },
  { id: 'mat_estoicismo', nome: 'Ética & Helenismo', cor: '#047857', icone: 'shield', meta_horas: 8 },
  { id: 'mat_epistemologia', nome: 'Epistemologia & Metafísica', cor: '#1D4ED8', icone: 'brain', meta_horas: 10 },
  { id: 'mat_filo_politica', nome: 'Ética & Filosofia Moderna', cor: '#7C3AED', icone: 'scale', meta_horas: 10 },
];

export const PHILOSOPHY_NOTES = [
  {
    id: 'seed_filo_nota_01',
    pasta_id: 'pasta_filosofia_antiga',
    tipo: 'estudo',
    titulo: 'Sócrates',
    autor: 'Atenas (470–399 a.C.)',
    materia: 'Filosofia Antiga',
    tags: ['filosofia', 'antiga', 'ética', 'maiêutica'],
    conteudo: `<h2>O Despertar da Filosofia Moral</h2>
<p>Sócrates não deixou obras escritas; seu pensamento chegou até nós principalmente pelos diálogos de [[Platão]] e pelos relatos de Xenofonte. Deslocou o eixo da filosofia da natureza física (<em>physis</em>) para o exame racional da alma e da virtude.</p>
<ul>
<li><strong>Ironia socrática:</strong> desmontar certezas dogmáticas ao evidenciar contradições internas no discurso do interlocutor.</li>
<li><strong>Maiêutica ("parto das ideias"):</strong> conduzir o diálogo por perguntas para que o próprio interlocutor alcance definições universais.</li>
<li><strong>Intelectualismo moral:</strong> ninguém faz o mal voluntariamente; o vício nasce da ignorância do bem.</li>
</ul>
<blockquote>"Uma vida sem exame não merece ser vivida." — Apologia de Sócrates (registrada por [[Platão]]).</blockquote>
<p>Seu rigor influenciou toda a escola clássica, passando por [[Platão]] e chegando até [[Aristóteles]].</p>`,
  },
  {
    id: 'seed_filo_nota_02',
    pasta_id: 'pasta_filosofia_antiga',
    tipo: 'estudo',
    titulo: 'Platão',
    autor: 'Atenas (428–348 a.C.)',
    materia: 'Filosofia Antiga',
    tags: ['filosofia', 'antiga', 'ideias', 'epistemologia'],
    conteudo: `<h2>Teoria das Formas e Academia de Atenas</h2>
<p>Discípulo de [[Sócrates]] e mestre de [[Aristóteles]], Platão fundou a Academia e formulou o dualismo ontológico para responder simultaneamente ao devir de [[Heráclito de Éfeso]] e à imutabilidade do ser de [[Parmênides de Eleia]].</p>
<ul>
<li><strong>Mundo Sensível vs. Mundo Inteligível:</strong> o mundo percebido pelos sentidos é mutável e imperfeito; as Ideias (Formas) são eternas, imutáveis e modelos da realidade.</li>
<li><strong>Alegoria da Caverna (<em>A República</em>):</strong> descreve a ascensão da opinião (<em>doxa</em>) ao conhecimento verdadeiro (<em>episteme</em>).</li>
<li><strong>Alma tripartite:</strong> racional (sabedoria), irascível (coragem) e concupiscente (temperança).</li>
</ul>
<blockquote>"A filosofia começa no espanto e conduz os olhos da alma para a Ideia do Bem."</blockquote>`,
  },
  {
    id: 'seed_filo_nota_03',
    pasta_id: 'pasta_filosofia_antiga',
    tipo: 'estudo',
    titulo: 'Aristóteles',
    autor: 'Estagira (384–322 a.C.)',
    materia: 'Filosofia Antiga',
    tags: ['filosofia', 'antiga', 'lógica', 'ética'],
    conteudo: `<h2>Hilemorfismo, Lógica e Ética das Virtudes</h2>
<p>Aluno de [[Platão]] por vinte anos e fundador do Liceu, Aristóteles rejeitou a separação das Formas em um mundo à parte, defendendo que a essência reside nas próprias substâncias individuais. Sua síntese orientou mais tarde [[São Tomás de Aquino]].</p>
<ul>
<li><strong>Matéria e Forma (Hilemorfismo):</strong> todo ser concreto une matéria (potência) e forma (ato).</li>
<li><strong>Quatro Causas:</strong> material, formal, eficiente e final (teleologia).</li>
<li><strong>Ética a Nicômaco:</strong> a felicidade (<em>eudaimonia</em>) realiza-se pela atividade racional segundo a virtude, entendida como justa medida entre dois extremos viciosos.</li>
</ul>
<blockquote>"A excelência é um hábito, não um ato isolado."</blockquote>
<p>Em contraste com o platonismo de [[Santo Agostinho]], o método empírico-lógico aristotélico consolidou o silogismo e a classificação das ciências.</p>`,
  },
  {
    id: 'seed_filo_nota_04',
    pasta_id: 'pasta_filosofia_antiga',
    tipo: 'estudo',
    titulo: 'Heráclito de Éfeso',
    autor: 'Éfeso (c. 535–475 a.C.)',
    materia: 'Filosofia Antiga',
    tags: ['filosofia', 'pré-socráticos', 'devir', 'metafísica'],
    conteudo: `<h2>O Devir Permanente e a Harmonia dos Opostos</h2>
<p>Conhecido como "o Obscuro" pela concisão aforística de seus fragmentos, Heráclito afirmou que a realidade é fluxo contínuo governado pelo <em>Logos</em> (razão cósmica ordenadora). Opôs-se diretamente à ontologia imóvel de [[Parmênides de Eleia]].</p>
<ul>
<li><strong>Panta rhei ("tudo flui"):</strong> a mudança é a lei fundamental do ser; o fogo simboliza a transformação constante.</li>
<li><strong>Unidade dos contrários:</strong> dia/noite, vida/morte e repouso/movimento dependem da tensão recíproca para existir.</li>
<li><strong>Influência tardia:</strong> sua dialética inspirou o dualismo corretivo de [[Platão]], a lógica histórica de [[Georg Wilhelm Friedrich Hegel]] e a crítica ao ser estático em [[Friedrich Nietzsche]].</li>
</ul>
<blockquote>"Não podemos banhar-nos duas vezes no mesmo rio."</blockquote>`,
  },
  {
    id: 'seed_filo_nota_05',
    pasta_id: 'pasta_filosofia_antiga',
    tipo: 'estudo',
    titulo: 'Parmênides de Eleia',
    autor: 'Eleia (c. 515–450 a.C.)',
    materia: 'Filosofia Antiga',
    tags: ['filosofia', 'pré-socráticos', 'ontologia', 'ser'],
    conteudo: `<h2>O Ser Imutável e a Via da Verdade</h2>
<p>Fundador da escola eleática, Parmênides distinguiu no seu poema filosófico a <em>Via da Verdade</em> (acessada pela razão) da <em>Via da Opinião</em> (baseada nos sentidos enganosos), estabelecendo o contraste clássico com [[Heráclito de Éfeso]].</p>
<ul>
<li><strong>Princípio de identidade ontológica:</strong> "O Ser é, e o Não-Ser não é".</li>
<li><strong>Atributos do Ser:</strong> uno, eterno, ingênito, indivisível e imóvel — pois mudar exigiria passar do não-ser ao ser.</li>
<li><strong>Legado:</strong> forçou [[Platão]] a formular a teoria das Formas e preparou a noção de substância única posteriormente radicalizada por [[Baruch Spinoza]].</li>
</ul>
<blockquote>"O mesmo é pensar e ser."</blockquote>`,
  },
  {
    id: 'seed_filo_nota_06',
    pasta_id: 'pasta_filosofia_antiga',
    tipo: 'estudo',
    titulo: 'Epicuro',
    autor: 'Samos / Atenas (341–270 a.C.)',
    materia: 'Ética & Helenismo',
    tags: ['filosofia', 'helenismo', 'epicureísmo', 'ética'],
    conteudo: `<h2>O Jardim, a Ataraxia e o Cálculo dos Prazeres</h2>
<p>Fundador do Jardim em Atenas, Epicuro propôs uma filosofia terapêutica voltada para libertar o ser humano do medo da morte e dos deuses, dialogando historicamente com a escola rival do estoicismo de [[Sêneca]] e [[Epicteto]].</p>
<ul>
<li><strong>Ataraxia e Aponia:</strong> o bem supremo é a tranquilidade da alma (<em>ataraxia</em>) e a ausência de dor física (<em>aponia</em>), não o excesso sensorial.</li>
<li><strong>Tetrapharmakos (quádruplo remédio):</strong> não temer os deuses, não temer a morte, o bem é fácil de obter e o mal é suportável.</li>
<li><strong>Classificação dos desejos:</strong> naturais e necessários (amizade, abrigo), naturais não necessários e vãos (riqueza ilimitada, fama).</li>
</ul>
<blockquote>"A morte nada é para nós: quando existimos, ela não existe; quando ela existe, nós já não existimos."</blockquote>
<p>Mesmo críticos estoicos como [[Sêneca]] citavam seus conselhos sobre sobriedade e amizade.</p>`,
  },
  {
    id: 'seed_filo_nota_07',
    pasta_id: 'pasta_filosofia_antiga',
    tipo: 'estudo',
    titulo: 'Sêneca',
    autor: 'Córdoba / Roma (4 a.C.–65 d.C.)',
    materia: 'Ética & Helenismo',
    tags: ['filosofia', 'estoicismo', 'ética', 'tempo'],
    conteudo: `<h2>A Brevidade da Vida e o Domínio do Tempo</h2>
<p>Filósofo, dramaturgo e estadista romano do estoicismo imperial, Sêneca escreveu cartas e tratados práticos sobre serenidade, ira e finitude, formando com [[Epicteto]] e [[Marco Aurélio]] a tríade maior do estoicismo tardio.</p>
<ul>
<li><strong>Uso consciente do tempo:</strong> não temos pouco tempo; desperdiçamos muito dele com distrações e ambições alheias.</li>
<li><strong>Praemeditatio malorum:</strong> antecipar mentalmente reveses reduz o choque emocional e fortalece o caráter.</li>
<li><strong>Liberdade interior:</strong> o sábio distingue o que pertence à fortuna externa do que pertence à própria virtude, dialogando também com máximas de [[Epicuro]].</li>
</ul>
<blockquote>"Sofremos mais na imaginação do que na realidade." — Cartas a Lucílio.</blockquote>`,
  },
  {
    id: 'seed_filo_nota_08',
    pasta_id: 'pasta_filosofia_antiga',
    tipo: 'estudo',
    titulo: 'Epicteto',
    autor: 'Hierápolis / Nicópolis (50–135 d.C.)',
    materia: 'Ética & Helenismo',
    tags: ['filosofia', 'estoicismo', 'ética', 'disciplina'],
    conteudo: `<h2>A Dicotomia do Controle</h2>
<p>Nascido escravizado em Hierápolis e posteriormente liberto, Epicteto fundou escola em Nicópolis; suas aulas foram compiladas por Arriano no <em>Encheirídion</em> (Manual) e nas <em>Diatribes</em>, tornando-se referência direta para [[Marco Aurélio]] e complementar a [[Sêneca]].</p>
<ul>
<li><strong>Dicotomia do controle:</strong> há coisas sob nosso domínio (juízos, intenções, desejos, aversões) e coisas fora dele (corpo, reputação, bens, eventos externos).</li>
<li><strong>Prohairesis (faculdade de escolha):</strong> a liberdade moral reside no assentimento racional dado às impressões mentais.</li>
<li><strong>Amor fati prático:</strong> desejar que os acontecimentos ocorram como ocorrem produz serenidade estável.</li>
</ul>
<blockquote>"O que perturba os homens não são as coisas em si, mas os juízos que fazem sobre elas."</blockquote>`,
  },
  {
    id: 'seed_filo_nota_09',
    pasta_id: 'pasta_filosofia_antiga',
    tipo: 'estudo',
    titulo: 'Marco Aurélio',
    autor: 'Roma (121–180 d.C.)',
    materia: 'Ética & Helenismo',
    tags: ['filosofia', 'estoicismo', 'meditações', 'dever'],
    conteudo: `<h2>Meditações e a Cidadela Interior</h2>
<p>Imperador romano e filósofo estoico profundamente influenciado pelos ensinamentos de [[Epicteto]] e pela tradição moral de [[Sêneca]], escreveu em grego suas <em>Meditações</em> como caderno privado de exame diário.</p>
<ul>
<li><strong>Cidadela interior:</strong> a mente racional pode recolher-se em si mesma a qualquer instante para recobrar lucidez diante do caos político ou da guerra.</li>
<li><strong>Cosmopolitismo (<em>Sympatheia</em>):</strong> todos os seres racionais cooperam no mesmo organismo cósmico e devem agir pelo bem comum.</li>
<li><strong>Transitoriedade:</strong> lembrar a brevidade da vida dissolve a vaidade e convoca ao cumprimento reto do dever presente.</li>
</ul>
<blockquote>"Você tem poder sobre sua mente — não sobre os eventos externos. Perceba isso e encontrará força."</blockquote>`,
  },
  {
    id: 'seed_filo_nota_10',
    pasta_id: 'pasta_filosofia_medieval',
    tipo: 'estudo',
    titulo: 'Santo Agostinho',
    autor: 'Hipona (354–430)',
    materia: 'Epistemologia & Metafísica',
    tags: ['filosofia', 'medieval', 'patrística', 'tempo'],
    conteudo: `<h2>Interioridade, Iluminação e Filosofia do Tempo</h2>
<p>Principal pensador da Patrística, Agostinho reinterpretou o pensamento de [[Platão]] à luz do cristianismo e influenciou tanto a escolástica de [[São Tomás de Aquino]] quanto o argumento da certeza do eu em [[René Descartes]].</p>
<ul>
<li><strong>Si fallor, sum ("Se me engano, existo"):</strong> antecipação do cogito cartesiano ao provar que duvidar já confirma a existência do sujeito pensante.</li>
<li><strong>Problema do mal:</strong> o mal não é uma substância criada, mas privação de bem (<em>privatio boni</em>) e desvio do livre-arbítrio.</li>
<li><strong>Tempo como distensão da alma:</strong> passado é memória, presente é atenção e futuro é expectativa na consciência.</li>
</ul>
<blockquote>"Não saias fora de ti; entra em ti mesmo: a verdade habita no homem interior."</blockquote>`,
  },
  {
    id: 'seed_filo_nota_11',
    pasta_id: 'pasta_filosofia_medieval',
    tipo: 'estudo',
    titulo: 'São Tomás de Aquino',
    autor: 'Roccasecca / Paris (1225–1274)',
    materia: 'Epistemologia & Metafísica',
    tags: ['filosofia', 'medieval', 'escolástica', 'metafísica'],
    conteudo: `<h2>Síntese entre Fé, Razão e Aristotelismo</h2>
<p>Ápice da Escolástica medieval, Tomás de Aquino integrou a metafísica e a física de [[Aristóteles]] com a teologia cristã herdada de [[Santo Agostinho]], demonstrando que fé e razão não se contradizem.</p>
<ul>
<li><strong>As Cinco Vias:</strong> demonstrações cosmológicas a posteriori partindo do movimento, da causalidade eficiente, da contingência, dos graus de perfeição e da finalidade no universo.</li>
<li><strong>Essência e Existência:</strong> nas criaturas a essência distingue-se do ato de existir; apenas no Ser necessário coincidem.</li>
<li><strong>Lei Natural:</strong> participação da criatura racional na ordem moral inteligível pelo uso prático da razão.</li>
</ul>
<blockquote>"A graça não destrói a natureza, mas a aperfeiçoa."</blockquote>`,
  },
  {
    id: 'seed_filo_nota_12',
    pasta_id: 'pasta_filosofia_medieval',
    tipo: 'estudo',
    titulo: 'René Descartes',
    autor: 'La Haye / Estocolmo (1596–1650)',
    materia: 'Epistemologia & Metafísica',
    tags: ['filosofia', 'moderna', 'racionalismo', 'epistemologia'],
    conteudo: `<h2>Dúvida Metódica, Cogito e Dualismo</h2>
<p>Pai do racionalismo moderno, Descartes propôs no <em>Discurso do Método</em> e nas <em>Meditações Metafísicas</em> reconstruir o saber sobre fundamentos indubitáveis — ponto de partida depois contestado pelo monismo de [[Baruch Spinoza]] e pelo empirismo de [[John Locke]] e [[David Hume]].</p>
<ul>
<li><strong>Dúvida hiperbólica:</strong> suspender provisoriamente sentidos, raciocínios matemáticos e até a hipótese do gênio maligno até restar uma verdade inabalável.</li>
<li><strong>Cogito, ergo sum:</strong> o ato de duvidar prova que o eu pensante (<em>res cogitans</em>) existe enquanto pensa, ecoando [[Santo Agostinho]].</li>
<li><strong>Quatro regras do método:</strong> evidência, análise, síntese e enumeração.</li>
</ul>
<blockquote>"Penso, logo existo."</blockquote>`,
  },
  {
    id: 'seed_filo_nota_13',
    pasta_id: 'pasta_filosofia_medieval',
    tipo: 'estudo',
    titulo: 'Baruch Spinoza',
    autor: 'Amsterdã / Haia (1632–1677)',
    materia: 'Epistemologia & Metafísica',
    tags: ['filosofia', 'moderna', 'racionalismo', 'ética'],
    conteudo: `<h2>Monismo da Substância e Conatus</h2>
<p>Respondendo ao dualismo mente-corpo de [[René Descartes]] e dialogando em rigor lógico com a tradição que vai de [[Parmênides de Eleia]] a [[Georg Wilhelm Friedrich Hegel]], Spinoza apresentou na <em>Ética</em> seu sistema demonstrado à maneira geométrica.</p>
<ul>
<li><strong>Deus sive Natura ("Deus ou a Natureza"):</strong> existe apenas uma única substância infinita; mente e corpo são modos de atributos distintos da mesma realidade.</li>
<li><strong>Conatus:</strong> o esforço essencial de cada ser para perseverar em seu próprio existir.</li>
<li><strong>Liberdade como conhecimento adequado:</strong> compreender a necessidade das causas transforma paixões passivas em ações alegres — tese que também ecoa em [[Friedrich Nietzsche]].</li>
</ul>
<blockquote>"Não rir, não chorar, nem detestar, mas compreender."</blockquote>`,
  },
  {
    id: 'seed_filo_nota_14',
    pasta_id: 'pasta_filosofia_contemp',
    tipo: 'estudo',
    titulo: 'John Locke',
    autor: 'Wrington / Oates (1632–1704)',
    materia: 'Ética & Filosofia Moderna',
    tags: ['filosofia', 'empirismo', 'política', 'liberalismo'],
    conteudo: `<h2>Tábula Rasa e Contrato Social Liberal</h2>
<p>Fundador do empirismo britânico moderno e do constitucionalismo liberal, Locke refutou as ideias inatas defendidas pelo racionalismo de [[René Descartes]] e lançou bases que seriam radicalizadas por [[David Hume]] e debatidas por [[Jean-Jacques Rousseau]].</p>
<ul>
<li><strong>Mente como tábula rasa:</strong> todo conhecimento origina-se da experiência externa (sensação) e interna (reflexão).</li>
<li><strong>Direitos naturais:</strong> vida, liberdade e propriedade antecedem o Estado.</li>
<li><strong>Governo por consentimento:</strong> se o soberano violar o contrato social, o povo preserva o direito legítimo à resistência.</li>
</ul>
<blockquote>"Onde não há lei, não há liberdade." — Segundo Tratado sobre o Governo.</blockquote>`,
  },
  {
    id: 'seed_filo_nota_15',
    pasta_id: 'pasta_filosofia_contemp',
    tipo: 'estudo',
    titulo: 'David Hume',
    autor: 'Edimburgo (1711–1776)',
    materia: 'Epistemologia & Metafísica',
    tags: ['filosofia', 'empirismo', 'ceticismo', 'causalidade'],
    conteudo: `<h2>Crítica à Causalidade e Hábito Empírico</h2>
<p>Levando o empirismo de [[John Locke]] às últimas consequências, Hume abalou a metafísica racionalista de [[René Descartes]] e provocou diretamente o despertar crítico de [[Immanuel Kant]].</p>
<ul>
<li><strong>Impressões vs. Ideias:</strong> ideias válidas são cópias mais fracas de impressões sensíveis ou reflexivas diretas.</li>
<li><strong>Problema da indução e causalidade:</strong> nunca observamos uma "conexão necessária" entre causa e efeito, apenas conjunção constante — nossa expectativa nasce do <em>hábito</em> (costume).</li>
<li><strong>Guilhotina de Hume:</strong> não se pode deduzir logicamente um "deve ser" normativo apenas de fatos ("é").</li>
</ul>
<blockquote>"O costume é o grande guia da vida humana."</blockquote>`,
  },
  {
    id: 'seed_filo_nota_16',
    pasta_id: 'pasta_filosofia_contemp',
    tipo: 'estudo',
    titulo: 'Jean-Jacques Rousseau',
    autor: 'Genebra / Ermenonville (1712–1778)',
    materia: 'Ética & Filosofia Moderna',
    tags: ['filosofia', 'iluminismo', 'política', 'contrato'],
    conteudo: `<h2>Vontade Geral e Crítica à Desigualdade</h2>
<p>Pensador decisivo do século XVIII, Rousseau dialogou com o contratualismo de [[John Locke]] e inspirou diretamente a filosofia moral da autonomia em [[Immanuel Kant]].</p>
<ul>
<li><strong>Origem da desigualdade:</strong> a propriedade privada e a comparação social (<em>amour-propre</em>) corrompem a bondade natural originária.</li>
<li><strong>Vontade Geral vs. Vontade de Todos:</strong> a soberania pertence inalienavelmente ao corpo político voltado ao interesse comum, não à simples soma de interesses egoístas.</li>
<li><strong>Liberdade moral:</strong> a obediência à lei que nós mesmos prescrevemos constitui a verdadeira liberdade.</li>
</ul>
<blockquote>"O homem nasce livre, e por toda parte encontra-se a ferros." — Do Contrato Social.</blockquote>`,
  },
  {
    id: 'seed_filo_nota_17',
    pasta_id: 'pasta_filosofia_contemp',
    tipo: 'estudo',
    titulo: 'Immanuel Kant',
    autor: 'Königsberg (1724–1804)',
    materia: 'Epistemologia & Metafísica',
    tags: ['filosofia', 'criticismo', 'iluminismo', 'ética'],
    conteudo: `<h2>Revolução Copernicana e Imperativo Categórico</h2>
<p>Acordado de seu "sono dogmático" pelo ceticismo de [[David Hume]] e inspirado pela ética da autonomia de [[Jean-Jacques Rousseau]], Kant sintetizou racionalismo ([[René Descartes]]) e empirismo ([[John Locke]]) no idealismo transcendental.</p>
<ul>
<li><strong>Fenômeno vs. Númeno:</strong> conhecemos os objetos conforme estruturados pelas formas a priori da sensibilidade (espaço e tempo) e categorias do entendimento, nunca a "coisa em si".</li>
<li><strong>Imperativo Categórico:</strong> age apenas segundo uma máxima que possas querer tornar lei universal, tratando a humanidade sempre como fim, nunca somente como meio.</li>
<li><strong>Desdobramentos:</strong> deu origem tanto ao sistema dialético de [[Georg Wilhelm Friedrich Hegel]] quanto à reinterpretação da coisa em si em [[Arthur Schopenhauer]].</li>
</ul>
<blockquote>"Ouse saber! Tenha a coragem de servir-te de teu próprio entendimento."</blockquote>`,
  },
  {
    id: 'seed_filo_nota_18',
    pasta_id: 'pasta_filosofia_contemp',
    tipo: 'estudo',
    titulo: 'Georg Wilhelm Friedrich Hegel',
    autor: 'Stuttgart / Berlim (1770–1831)',
    materia: 'Epistemologia & Metafísica',
    tags: ['filosofia', 'idealismo', 'dialética', 'história'],
    conteudo: `<h2>Dialética Histórica e Fenomenologia do Espírito</h2>
<p>Partindo do criticismo de [[Immanuel Kant]], da substância de [[Baruch Spinoza]] e da tensão dinâmica de [[Heráclito de Éfeso]], Hegel concebeu a realidade como processo histórico racional em constante autodesenvolvimento.</p>
<ul>
<li><strong>Movimento dialético (Aufhebung):</strong> afirmação, negação e suprassunção — superar conservando o momento anterior em síntese mais concreta.</li>
<li><strong>Dialética do Senhor e do Escravo:</strong> a autoconsciência exige reconhecimento mútuo e se transforma pelo trabalho na natureza.</li>
<li><strong>Espírito Absoluto:</strong> arte, religião e filosofia como graus de autocompreensão da razão na história — alvo central da oposição vigorosa de [[Arthur Schopenhauer]].</li>
</ul>
<blockquote>"A coruja de Minerva só levanta voo ao cair do crepúsculo."</blockquote>`,
  },
  {
    id: 'seed_filo_nota_19',
    pasta_id: 'pasta_filosofia_contemp',
    tipo: 'estudo',
    titulo: 'Arthur Schopenhauer',
    autor: 'Danzig / Frankfurt (1788–1860)',
    materia: 'Ética & Filosofia Moderna',
    tags: ['filosofia', 'seculo-xix', 'vontade', 'estética'],
    conteudo: `<h2>O Mundo como Vontade e Representação</h2>
<p>Reivindicando o legado de [[Platão]] e [[Immanuel Kant]] em aberta oposição ao otimismo racionalista de [[Georg Wilhelm Friedrich Hegel]], Schopenhauer identificou a "coisa em si" kantiana como uma força cega, insaciável e sem finalidade última: a <em>Vontade</em>.</p>
<ul>
<li><strong>Pêndulo da existência:</strong> a vida oscila entre a dor da carência e o tédio da saciedade.</li>
<li><strong>Contemplação estética:</strong> a arte — e especialmente a música — suspende temporariamente a tirania do desejo.</li>
<li><strong>Ética da compaixão:</strong> reconhecer a mesma Vontade em todos os seres fundamenta a compaixão universal; sua obra marcou profundamente a juventude filosófica de [[Friedrich Nietzsche]].</li>
</ul>
<blockquote>"O mundo é minha representação; sua essência íntima é Vontade."</blockquote>`,
  },
  {
    id: 'seed_filo_nota_20',
    pasta_id: 'pasta_filosofia_contemp',
    tipo: 'estudo',
    titulo: 'Friedrich Nietzsche',
    autor: 'Röcken / Weimar (1844–1900)',
    materia: 'Ética & Filosofia Moderna',
    tags: ['filosofia', 'seculo-xix', 'valores', 'niilismo'],
    conteudo: `<h2>Transvaloração dos Valores e Amor Fati</h2>
<p>Formado inicialmente sob influência de [[Arthur Schopenhauer]] e admirador do fluxo de [[Heráclito de Éfeso]] e da psicologia lúcida de [[Baruch Spinoza]], Nietzsche empreendeu uma crítica radical à metafísica ocidental inaugurada por [[Sócrates]] e [[Platão]].</p>
<ul>
<li><strong>Apolíneo e Dionisíaco:</strong> tensão criadora entre forma luminosa (Apolo) e embriaguez trágica da vida (Dioniso).</li>
<li><strong>Genealogia da Moral e Niilismo:</strong> o esvaziamento dos valores suprassensíveis exige uma nova criação afirmativa de sentido, em vez de ressentimento.</li>
<li><strong>Eterno Retorno e <em>Amor Fati</em>:</strong> viver cada instante com tamanha grandeza que se deseje repeti-lo eternamente, ecoando o amor ao destino de [[Marco Aurélio]] e [[Epicteto]].</li>
</ul>
<blockquote>"Torna-te quem tu és." — Assim Falou Zaratustra.</blockquote>`,
  },
];

export const PHILOSOPHY_FLASHCARDS = [
  {
    id: 'seed_filo_card_01',
    nota_id: 'seed_filo_nota_01',
    materia_id: 'mat_filo_antiga',
    frente: 'Em Sócrates, qual a diferença entre Ironia e Maiêutica?',
    verso: 'A ironia socrática expõe a contradição de saberes aparentes ("só sei que nada sei"); a maiêutica conduz o interlocutor por perguntas a dar à luz definições verdadeiras por si mesmo.',
  },
  {
    id: 'seed_filo_card_02',
    nota_id: 'seed_filo_nota_02',
    materia_id: 'mat_filo_antiga',
    frente: 'Na Alegoria da Caverna de Platão, o que representam as sombras e o Sol fora da caverna?',
    verso: 'As sombras representam as opiniões enganosas do mundo sensível (doxa); o Sol representa a Ideia suprema do Bem no mundo inteligível (episteme).',
  },
  {
    id: 'seed_filo_card_03',
    nota_id: 'seed_filo_nota_03',
    materia_id: 'mat_filo_antiga',
    frente: 'Para Aristóteles, como a virtude ética é definida na Ética a Nicômaco?',
    verso: 'Como um hábito deliberado situado na justa medida (mediania) entre dois extremos viciosos: um por excesso e outro por falta (ex.: coragem entre temeridade e covardia).',
  },
  {
    id: 'seed_filo_card_04',
    nota_id: 'seed_filo_nota_04',
    materia_id: 'mat_filo_antiga',
    frente: 'O que significa o "Logos" e a doutrina do fluxo em Heráclito de Éfeso?',
    verso: 'Tudo está em mudança contínua ("não se entra duas vezes no mesmo rio"), mas essa transformação obedece a uma ordem racional oculta (Logos) baseada na tensão dos opostos.',
  },
  {
    id: 'seed_filo_card_05',
    nota_id: 'seed_filo_nota_05',
    materia_id: 'mat_filo_antiga',
    frente: 'Por que Parmênides nega a existência real da mudança e da multiplicidade?',
    verso: 'Porque "o Ser é, e o Não-Ser não é": mudar implicaria surgir do nada ou passar ao não-ser, o que a razão rejeita; logo, o Ser verdadeiro é uno, eterno e imóvel.',
  },
  {
    id: 'seed_filo_card_06',
    nota_id: 'seed_filo_nota_06',
    materia_id: 'mat_estoicismo',
    frente: 'O que são Ataraxia e Aponia na ética de Epicuro?',
    verso: 'Ataraxia é a imperturbabilidade/tranquilidade da alma livre de medos; Aponia é a ausência de dor corporal. Juntas definem o prazer estável (catastemático).',
  },
  {
    id: 'seed_filo_card_07',
    nota_id: 'seed_filo_nota_07',
    materia_id: 'mat_estoicismo',
    frente: 'O que Sêneca propõe com a prática estoica da "praemeditatio malorum"?',
    verso: 'Antecipar lucidamente adversidades possíveis antes que aconteçam, reduzindo o impacto do pânico e fortalecendo a serenidade diante da perda.',
  },
  {
    id: 'seed_filo_card_08',
    nota_id: 'seed_filo_nota_08',
    materia_id: 'mat_estoicismo',
    frente: 'Como funciona a Dicotomia do Controle formulada por Epicteto?',
    verso: 'Divide tudo entre o que depende de nós (nossos juízos, intenções e escolhas) e o que não depende de nós (eventos externos, opinião alheia, fortuna).',
  },
  {
    id: 'seed_filo_card_09',
    nota_id: 'seed_filo_nota_09',
    materia_id: 'mat_estoicismo',
    frente: 'Qual a ideia central da "Cidadela Interior" nas Meditações de Marco Aurélio?',
    verso: 'A razão governante pode retirar-se para dentro de si mesma a qualquer momento, encontrando calma, lucidez e fidelidade ao bem comum apesar do tumulto externo.',
  },
  {
    id: 'seed_filo_card_10',
    nota_id: 'seed_filo_nota_10',
    materia_id: 'mat_epistemologia',
    frente: 'Como Santo Agostinho explica o tempo nas Confissões?',
    verso: 'Como distensão da alma (distentio animi): o passado existe como memória presente, o presente como atenção imediata e o futuro como expectativa.',
  },
  {
    id: 'seed_filo_card_11',
    nota_id: 'seed_filo_nota_11',
    materia_id: 'mat_epistemologia',
    frente: 'Quais são as Cinco Vias de São Tomás de Aquino em linhas gerais?',
    verso: 'Argumentos racionais a posteriori a partir do mundo sensível: 1) Primeiro Motor, 2) Causa Eficiente Primeira, 3) Ser Necessário, 4) Graus de Perfeição e 5) Governo Teleológico.',
  },
  {
    id: 'seed_filo_card_12',
    nota_id: 'seed_filo_nota_12',
    materia_id: 'mat_epistemologia',
    frente: 'Por que "Penso, logo existo" resiste à dúvida metódica de René Descartes?',
    verso: 'Mesmo se todos os sentidos ou raciocínios estiverem enganados por um gênio maligno, o próprio ato de duvidar exige um sujeito pensante que existe enquanto pensa.',
  },
  {
    id: 'seed_filo_card_13',
    nota_id: 'seed_filo_nota_13',
    materia_id: 'mat_epistemologia',
    frente: 'O que significa "Deus sive Natura" e "Conatus" em Baruch Spinoza?',
    verso: 'Deus e a Natureza são a mesma substância única (monismo); Conatus é o esforço intrínseco de cada ente singular para perseverar em seu próprio ser.',
  },
  {
    id: 'seed_filo_card_14',
    nota_id: 'seed_filo_nota_14',
    materia_id: 'mat_filo_politica',
    frente: 'Para John Locke, qual a fonte de legitimidade do governo e quando cabe resistência?',
    verso: 'O consentimento dos governados para proteger os direitos naturais (vida, liberdade e propriedade); se o poder virar tirania contra esses direitos, o contrato é rompido.',
  },
  {
    id: 'seed_filo_card_15',
    nota_id: 'seed_filo_nota_15',
    materia_id: 'mat_epistemologia',
    frente: 'Qual a crítica de David Hume à ideia de causalidade necessária?',
    verso: 'A experiência mostra apenas sucessão e conjunção constante entre eventos A e B, nunca a força necessária; esperar que B siga A resulta do hábito psicológico, não da razão pura.',
  },
  {
    id: 'seed_filo_card_16',
    nota_id: 'seed_filo_nota_16',
    materia_id: 'mat_filo_politica',
    frente: 'Qual a diferença entre "Vontade Geral" e "Vontade de Todos" em Rousseau?',
    verso: 'A Vontade de Todos é a mera soma de interesses particulares; a Vontade Geral visa exclusivamente ao interesse comum e à igualdade dos cidadãos sob a lei.',
  },
  {
    id: 'seed_filo_card_17',
    nota_id: 'seed_filo_nota_17',
    materia_id: 'mat_epistemologia',
    frente: 'Qual a primeira formulação do Imperativo Categórico de Immanuel Kant?',
    verso: 'Age apenas segundo uma máxima tal que possas ao mesmo tempo querer que ela se torne lei universal (universalizabilidade racional do dever, sem exceção egoísta).',
  },
  {
    id: 'seed_filo_card_18',
    nota_id: 'seed_filo_nota_18',
    materia_id: 'mat_epistemologia',
    frente: 'O que significa o conceito hegeliano de Aufhebung (suprassunção)?',
    verso: 'Movimento dialético que simultaneamente nega um estágio limitado, conserva seu conteúdo essencial e o eleva a uma síntese mais abrangente.',
  },
  {
    id: 'seed_filo_card_19',
    nota_id: 'seed_filo_nota_19',
    materia_id: 'mat_filo_politica',
    frente: 'Por que Schopenhauer afirma que a vida oscila entre a dor e o tédio?',
    verso: 'Porque a Vontade é desejo cego e insaciável: enquanto falta o objeto desejado há sofrimento; quando é alcançado, sobrevém o vazio e o tédio até surgir novo desejo.',
  },
  {
    id: 'seed_filo_card_20',
    nota_id: 'seed_filo_nota_20',
    materia_id: 'mat_filo_politica',
    frente: 'Como Nietzsche conecta o "Eterno Retorno" ao "Amor Fati"?',
    verso: 'Como critério existencial supremo: afirmar a vida de tal modo que se deseje o retorno eterno de cada dor e alegria sem ressentimento — amar o destino (amor fati).',
  },
];

export const PHILOSOPHY_POEMS = [
  {
    id: 'seed_filo_poema_01',
    titulo: 'Cidadela Interior (Meditações)',
    autor: 'Marco Aurélio',
    epoca: 'Estoicismo',
    corpo: 'Você tem poder sobre sua mente.\nNão sobre os eventos externos.\nPerceba isso e encontrará força.\nA felicidade depende da qualidade dos seus pensamentos.',
  },
  {
    id: 'seed_filo_poema_02',
    titulo: 'Sobre a Brevidade da Vida',
    autor: 'Sêneca',
    epoca: 'Estoicismo',
    corpo: 'Não é que tenhamos pouco tempo.\nÉ que perdemos muito tempo.\nA vida é longa se soubermos usá-la.\nVive logo no instante presente.',
  },
  {
    id: 'seed_filo_poema_03',
    titulo: 'O Fogo do Devir',
    autor: 'Heráclito de Éfeso',
    epoca: 'Pré-Socráticos',
    corpo: 'Tudo flui e nada permanece.\nNão entramos duas vezes no mesmo rio.\nA harmonia oculta vale mais que a visível.\nO caminho para cima e para baixo é o mesmo.',
  },
  {
    id: 'seed_filo_poema_04',
    titulo: 'A Alegoria da Caverna (Síntese)',
    autor: 'Platão',
    epoca: 'Filosofia Antiga',
    corpo: 'Olhar apenas sombras na parede não basta.\nÉ preciso voltar os olhos para a luz.\nA filosofia começa no espanto.\nConhecer é lembrar da verdade do bem.',
  },
];

export const PHILOSOPHY_SESSIONS = [
  {
    id: 'seed_filo_sessao_01',
    materia_id: 'mat_filo_antiga',
    tipo: 'pomodoro',
    duracao_minutos: 25,
    concluida: 1,
  },
  {
    id: 'seed_filo_sessao_02',
    materia_id: 'mat_estoicismo',
    tipo: 'foco',
    duracao_minutos: 50,
    concluida: 1,
  },
  {
    id: 'seed_filo_sessao_03',
    materia_id: 'mat_epistemologia',
    tipo: 'pomodoro',
    duracao_minutos: 25,
    concluida: 1,
  },
];

/**
 * Insere de forma idempotente (INSERT OR IGNORE) as 20 notas de filósofos,
 * 20 flashcards FSRS, 4 textos filosóficos do Dojo, pastas, matérias e sessões.
 */
export function seedPhilosophyPack(db) {
  if (!db || typeof db.run !== 'function') {
    return { notas: 0, flashcards: 0, poemas: 0 };
  }

  for (const pasta of PHILOSOPHY_FOLDERS) {
    db.run(
      'INSERT OR IGNORE INTO pastas (id, nome, parent_id, cor, icone) VALUES (?, ?, ?, ?, ?)',
      [pasta.id, pasta.nome, pasta.parent_id, pasta.cor, pasta.icone]
    );
  }

  for (const mat of PHILOSOPHY_MATERIAS) {
    db.run(
      'INSERT OR IGNORE INTO materias (id, nome, cor, icone, meta_horas) VALUES (?, ?, ?, ?, ?)',
      [mat.id, mat.nome, mat.cor, mat.icone, mat.meta_horas]
    );
  }

  for (const nota of PHILOSOPHY_NOTES) {
    db.run(
      `INSERT OR IGNORE INTO notas (
        id, pasta_id, tipo, titulo, conteudo, tags, status, autor, materia
      ) VALUES (?, ?, ?, ?, ?, ?, 'ativo', ?, ?)`,
      [
        nota.id,
        nota.pasta_id,
        nota.tipo,
        nota.titulo,
        nota.conteudo,
        JSON.stringify(nota.tags),
        nota.autor,
        nota.materia,
      ]
    );
  }

  for (const card of PHILOSOPHY_FLASHCARDS) {
    db.run(
      `INSERT OR IGNORE INTO flashcards (
        id, nota_id, materia_id, frente, verso, state, next_review
      ) VALUES (?, ?, ?, ?, ?, 'new', NULL)`,
      [card.id, card.nota_id, card.materia_id, card.frente, card.verso]
    );
  }

  for (const poema of PHILOSOPHY_POEMS) {
    db.run(
      'INSERT OR IGNORE INTO poemas (id, titulo, autor, corpo, epoca) VALUES (?, ?, ?, ?, ?)',
      [poema.id, poema.titulo, poema.autor, poema.corpo, poema.epoca]
    );
  }

  for (const sessao of PHILOSOPHY_SESSIONS) {
    db.run(
      `INSERT OR IGNORE INTO sessoes_estudo (
        id, materia_id, tipo, duracao_minutos, concluida, started_at, ended_at
      ) VALUES (?, ?, ?, ?, ?, datetime('now', '-2 hours'), datetime('now', '-1 hour'))`,
      [sessao.id, sessao.materia_id, sessao.tipo, sessao.duracao_minutos, sessao.concluida]
    );
  }

  return {
    notas: PHILOSOPHY_NOTES.length,
    flashcards: PHILOSOPHY_FLASHCARDS.length,
    poemas: PHILOSOPHY_POEMS.length,
  };
}

function isTestEnvironment() {
  try {
    if (typeof import.meta !== 'undefined' && import.meta.env?.MODE === 'test') {
      return true;
    }
  } catch { /* ignore */ }
  return typeof process !== 'undefined' && Boolean(process.env?.VITEST);
}

/**
 * Aplica automaticamente o pacote de 20 filósofos uma única vez na sessão real do app
 * (não executa em testes automatizados para manter suítes de teste determinísticas).
 */
export function applyPhilosophySeedIfNeeded(db, saveDB) {
  if (!db || isTestEnvironment()) {
    return { applied: false };
  }

  try {
    if (typeof localStorage !== 'undefined' && localStorage.getItem(PHILOSOPHY_SEED_FLAG) === 'applied') {
      return { applied: false };
    }
  } catch { /* ignore */ }

  const summary = seedPhilosophyPack(db);
  if (typeof saveDB === 'function') {
    saveDB();
  }

  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(PHILOSOPHY_SEED_FLAG, 'applied');
    }
  } catch { /* ignore */ }

  return { applied: true, ...summary };
}
