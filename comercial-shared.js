/**
 * Dados e cálculos partilhados — comparativo + proposta comercial.
 */
(function (global) {
    var PLANS = {
        essencial: {
            id: 'essencial',
            name: 'Essencial',
            setup: 2500,
            monthly: 249,
            annual: 4900,
            users: 3,
            products: 15,
            trainingHours: '1 h 30',
            trainingLabel: '1 h 30',
            support: '30 dias',
            timeline: '5–10 dias úteis'
        },
        profissional: {
            id: 'profissional',
            name: 'Profissional',
            setup: 4900,
            monthly: 349,
            annual: 9990,
            users: 8,
            products: 30,
            trainingHours: '3 horas',
            trainingLabel: '3 horas',
            support: '90 dias prioritário',
            timeline: '7–14 dias úteis'
        },
        premium: {
            id: 'premium',
            name: 'Premium',
            setup: 6900,
            monthly: 549,
            annual: 12400,
            users: 12,
            products: 60,
            trainingHours: '5 horas + manual',
            trainingLabel: '5 horas + manual de operação',
            support: '12 meses (SLA 3 h)',
            timeline: '10–18 dias úteis'
        }
    };

    var ADDONS = [
        {
            id: 'thermal',
            name: 'Impressora térmica + instalação',
            setup: 1200,
            monthly: 0,
            annual: 0,
            label: 'R$ 1.200 (único)',
            excludePlans: ['premium'],
            note: 'Já incluído no Premium'
        },
        {
            id: 'products',
            name: 'Lote 10 produtos / fichas técnicas extra',
            setup: 400,
            monthly: 0,
            annual: 0,
            label: 'R$ 400 (único)'
        },
        {
            id: 'pix',
            name: 'Integração Pix (Mercado Pago)',
            setup: 2500,
            monthly: 49,
            annual: 0,
            label: 'R$ 2.500 + R$ 49/mês'
        },
        {
            id: 'hosting',
            name: 'Hospedagem ano 2+',
            setup: 0,
            monthly: 0,
            annual: 600,
            label: 'R$ 600/ano',
            excludePlans: ['premium'],
            note: 'Incluída no 1.º ano do Premium'
        },
        {
            id: 'training',
            name: 'Treinamento extra (2 h)',
            setup: 350,
            monthly: 0,
            annual: 0,
            label: 'R$ 350 (único)'
        }
    ];

    var SCOPE = {
        base: [
            'Cardápio digital e pedidos online (entrega e retirada) com cadastro de clientes',
            'Personalização de produtos (extras e remoções) no checkout',
            'Painel de cozinha (KDS) — fila de pedidos, estados e timers',
            'Gestão de produtos, categorias e pausa de itens no cardápio',
            'Relatórios de vendas com exportação CSV'
        ],
        profissional: [
            'Mesas do salão com QR code (cliente pede pelo telemóvel) + impressão de QR codes',
            'Configuração da quantidade de mesas e lugares por mesa',
            'Aplicação garçom (web responsiva) — pedidos salão, retirada e entrega',
            'Cupons de desconto (percentual ou valor fixo)',
            'Zonas de entrega por faixa de CEP (taxa e prazo estimado)',
            'CRM de clientes e histórico de pedidos',
            'Estoque de matéria-prima, ficha técnica (BOM) e alertas de stock mínimo',
            'Configuração de formas de pagamento por canal (site, PDV, mesas, garçom)',
            'Fluxo de caixa (abertura e fechamento de turno)'
        ],
        premium: [
            'Impressão térmica (cozinha + caixa) incluída',
            'Hospedagem gerida (VPS + SSL) no 1.º ano',
            'Branding personalizado (logo / ticket)',
            'Roadmap prioritário — 1 item em 60 dias',
            'Suporte estendido com SLA de resposta em 3 horas'
        ]
    };

    var STORAGE_KEY = 'comercial_proposta_v1';

    var DEFAULT_CLIENT = {
        proposalNumber: '',
        businessName: '',
        contactName: '',
        email: '',
        phone: '',
        document: '',
        address: '',
        city: ''
    };

    function money(n) {
        return 'R$ ' + Number(n).toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
    }

    function moneyDec(n) {
        return 'R$ ' + Number(n).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }

    function isAddonAvailable(addon, planId) {
        if (!planId) return true;
        return !(addon.excludePlans && addon.excludePlans.indexOf(planId) !== -1);
    }

    function normalizeClient(raw) {
        var client = {};
        Object.keys(DEFAULT_CLIENT).forEach(function (key) {
            var val = raw && raw[key] != null ? String(raw[key]).trim() : '';
            client[key] = val.slice(0, 200);
        });
        return client;
    }

    function normalizeState(raw) {
        if (!raw || typeof raw !== 'object' || !raw.plan || !PLANS[raw.plan]) {
            return null;
        }
        var addons = {};
        if (Array.isArray(raw.addons)) {
            raw.addons.forEach(function (id) {
                if (typeof id === 'string') addons[id] = true;
            });
        } else if (raw.addons && typeof raw.addons === 'object') {
            Object.keys(raw.addons).forEach(function (id) {
                if (raw.addons[id]) addons[id] = true;
            });
        }
        return {
            plan: raw.plan,
            addons: addons,
            billing: raw.billing === 'annual' ? 'annual' : 'monthly',
            generatedAt: raw.generatedAt || new Date().toISOString().slice(0, 10),
            client: normalizeClient(raw.client)
        };
    }

    function selectedAddons(state) {
        return ADDONS.filter(function (a) {
            return state.addons[a.id] && isAddonAvailable(a, state.plan);
        });
    }

    function compute(state) {
        var normalized = normalizeState(state);
        if (!normalized) return null;

        var plan = PLANS[normalized.plan];
        var addons = selectedAddons(normalized);
        var billing = normalized.billing;
        var lines = [];
        var initial = 0;
        var recurring = 0;
        var annualExtra = 0;

        lines.push({ label: 'Plano ' + plan.name, value: '—', kind: 'plan' });

        if (billing === 'monthly') {
            initial += plan.setup;
            recurring += plan.monthly;
            lines.push({ label: 'Setup do plano', value: money(plan.setup), amount: plan.setup, kind: 'setup' });
            lines.push({ label: 'Mensalidade do plano', value: money(plan.monthly) + '/mês', amount: plan.monthly, kind: 'monthly' });
        } else {
            initial += plan.annual;
            lines.push({ label: 'Licença anual do plano', value: money(plan.annual) + '/ano', amount: plan.annual, kind: 'annual' });
        }

        addons.forEach(function (a) {
            if (a.setup > 0) {
                initial += a.setup;
                lines.push({
                    label: a.name,
                    value: money(a.setup) + (a.monthly > 0 ? ' + mensal' : ''),
                    amount: a.setup,
                    kind: 'addon-setup',
                    addonId: a.id
                });
            }
            if (a.monthly > 0) {
                recurring += a.monthly;
            }
            if (a.annual > 0) {
                annualExtra += a.annual;
                lines.push({ label: a.name, value: money(a.annual) + '/ano', amount: a.annual, kind: 'addon-annual', addonId: a.id });
            }
        });

        var implBase = billing === 'monthly' ? plan.setup : plan.annual;
        var year1 = initial + recurring * 12 + annualExtra;

        return {
            plan: plan,
            planId: normalized.plan,
            billing: billing,
            addons: addons,
            lines: lines,
            initial: initial,
            recurring: recurring,
            annualExtra: annualExtra,
            year1: year1,
            implBase: implBase,
            generatedAt: normalized.generatedAt
        };
    }

    function getScope(planId) {
        var items = SCOPE.base.slice();
        if (planId === 'profissional' || planId === 'premium') {
            items = items.concat(SCOPE.professional);
        }
        if (planId === 'premium') {
            items = items.concat(SCOPE.premium);
        }
        var plan = PLANS[planId];
        items.push('Até <strong>' + plan.users + ' utilizadores</strong> staff (gerente, cozinha, garçom, etc.)');
        return items;
    }

    function getImplementationRows(planId, addons) {
        var plan = PLANS[planId];
        var rows = [
            ['Instalação', 'Servidor / hospedagem acordada, base de dados MySQL, configuração inicial']
        ];
        rows.push(['Cardápio', 'Cadastro de até <strong>' + plan.products + ' produtos</strong> (fornecidos pelo cliente)']);
        if (planId !== 'essencial') {
            rows.push(['Fichas técnicas', 'Até <strong>5 receitas</strong> de exemplo configuradas no estoque']);
            rows.push(['Mesas', 'Configuração de mesas + ficheiro para impressão de QR codes']);
        }
        addons.forEach(function (a) {
            if (a.id === 'thermal') {
                rows.push(['Impressão térmica', 'Instalação e configuração presencial (cozinha + caixa)']);
            }
            if (a.id === 'pix') {
                rows.push(['Pix Mercado Pago', 'Integração e testes de pagamento automático']);
            }
            if (a.id === 'products') {
                rows.push(['Produtos extra', 'Cadastro de mais 10 produtos / fichas técnicas']);
            }
            if (a.id === 'training') {
                rows.push(['Treinamento extra', 'Sessão adicional de <strong>2 horas</strong>']);
            }
        });
        rows.push(['Treinamento', '<strong>' + plan.trainingLabel + '</strong> (equipa operacional), presencial ou remoto']);
        rows.push(['Go-live', 'Acompanhamento no 1.º dia de operação com o sistema']);
        rows.push(['Suporte', '<strong>' + plan.support + '</strong> pós go-live']);
        if (planId === 'premium') {
            rows.push(['Hospedagem', 'VPS gerida + certificado SSL (1.º ano incluído)']);
        }
        return rows;
    }

    function getUnselectedAddons(planId, selectedIds) {
        var selected = {};
        selectedIds.forEach(function (a) { selected[a.id] = true; });
        return ADDONS.filter(function (a) {
            return isAddonAvailable(a, planId) && !selected[a.id];
        });
    }

    function getLimitations(planId, addons) {
        var hasThermal = planId === 'premium' || addons.some(function (a) { return a.id === 'thermal'; });
        var hasPix = addons.some(function (a) { return a.id === 'pix'; });
        var parts = [];
        if (!hasPix) {
            parts.push('Pagamentos Pix, dinheiro e cartão são registados manualmente (sem gateway automático), salvo add-on Pix contratado.');
        } else {
            parts.push('Integração Pix automática via Mercado Pago incluída nesta proposta.');
        }
        if (!hasThermal) {
            parts.push('Impressão térmica não incluída no plano base (add-on disponível por ' + money(1200) + ').');
        } else if (planId !== 'premium') {
            parts.push('Impressão térmica incluída via add-on contratado.');
        } else {
            parts.push('Impressão térmica incluída no Plano Premium.');
        }
        if (planId !== 'premium') {
            parts.push('Hospedagem gerida (VPS + SSL) disponível no Plano Premium ou add-on a partir do 2.º ano.');
        }
        return parts.join(' ');
    }

    function saveState(state) {
        var normalized = normalizeState(state);
        if (!normalized) return false;
        try {
            var existing = loadState();
            var client = normalized.client;
            if (existing && existing.client && !hasClientData(normalized.client)) {
                client = existing.client;
            }
            sessionStorage.setItem(STORAGE_KEY, JSON.stringify({
                plan: normalized.plan,
                addons: Object.keys(normalized.addons),
                billing: normalized.billing,
                generatedAt: normalized.generatedAt || new Date().toISOString().slice(0, 10),
                client: client
            }));
            return true;
        } catch (e) {
            return false;
        }
    }

    function hasClientData(client) {
        if (!client) return false;
        return Object.keys(DEFAULT_CLIENT).some(function (key) {
            return !!client[key];
        });
    }

    function updateClient(state, patch) {
        if (!state) return null;
        var next = normalizeState(state);
        if (!next) return null;
        next.client = normalizeClient(Object.assign({}, next.client, patch || {}));
        saveState(next);
        return next;
    }

    function loadState() {
        try {
            var raw = sessionStorage.getItem(STORAGE_KEY);
            if (!raw) return null;
            var parsed = JSON.parse(raw);
            if (!parsed.client) parsed.client = {};
            return normalizeState(parsed);
        } catch (e) {
            return null;
        }
    }

    function formatDatePt(iso) {
        if (!iso) return '____________';
        var p = iso.split('-');
        if (p.length !== 3) return iso;
        return p[2] + '/' + p[1] + '/' + p[0];
    }

    global.ComercialShared = {
        PLANS: PLANS,
        ADDONS: ADDONS,
        DEFAULT_CLIENT: DEFAULT_CLIENT,
        STORAGE_KEY: STORAGE_KEY,
        money: money,
        moneyDec: moneyDec,
        isAddonAvailable: isAddonAvailable,
        normalizeState: normalizeState,
        normalizeClient: normalizeClient,
        selectedAddons: selectedAddons,
        compute: compute,
        getScope: getScope,
        getImplementationRows: getImplementationRows,
        getUnselectedAddons: getUnselectedAddons,
        getLimitations: getLimitations,
        saveState: saveState,
        updateClient: updateClient,
        hasClientData: hasClientData,
        loadState: loadState,
        formatDatePt: formatDatePt
    };
})(typeof window !== 'undefined' ? window : this);
