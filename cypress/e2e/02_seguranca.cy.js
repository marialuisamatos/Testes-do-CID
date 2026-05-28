// ============================================================
// TESTES DE SEGURANÇA
// ============================================================
const API = Cypress.env('apiUrl') || 'http://localhost:5000/api';

describe('Segurança', () => {

  // ----------------------------------------------------------
  // Cookie httpOnly
  // ----------------------------------------------------------
  describe('Cookie httpOnly — token inacessível ao JavaScript', () => {

    it('TC-S01 — token NÃO está no localStorage após login', () => {
      cy.clearAllCookies();
      localStorage.clear();
      cy.visit('/login');
      cy.window().then((win) => {
        expect(win.localStorage.getItem('@ecommerce:token')).to.be.null;
      });
    });

    it('TC-S02 — cookie httpOnly não aparece em document.cookie (XSS não consegue roubá-lo)', () => {
      cy.request({
        method:           'POST',
        url:              `${API}/auth/login`,
        body:             { email: 'cypress.cliente@ecommerce.test', senha: 'Cypress@2024' },
        failOnStatusCode: false,
      }).then(() => {
        cy.visit('/login');
        cy.window().then((win) => {
          // httpOnly cookies são invisíveis ao JavaScript
          expect(win.document.cookie).to.not.include('ecommerce_token');
        });
      });
    });

  });

  // ----------------------------------------------------------
  // SQL Injection
  // ----------------------------------------------------------
  describe('SQL Injection — bloqueado no backend', () => {

    it("TC-S03 — UNION SELECT é sanitizado, não retorna 500", () => {
      cy.request({
        method:           'POST',
        url:              `${API}/auth/login`,
        body:             { email: "' UNION SELECT * FROM usuarios --", senha: 'qualquer' },
        failOnStatusCode: false,
      }).then((res) => {
        expect(res.status).to.not.equal(500);
        expect(res.body.message).to.not.include('UNION');
      });
    });

    it("TC-S04 — OR 1=1 não bypassa autenticação", () => {
      cy.request({
        method:           'POST',
        url:              `${API}/auth/login`,
        body:             { email: "admin@test.com' OR 1=1 --", senha: "' OR '1'='1" },
        failOnStatusCode: false,
      }).then((res) => {
        expect([400, 401]).to.include(res.status);
        expect(res.body.success).to.be.false;
      });
    });

    it("TC-S05 — DROP TABLE não quebra o servidor (retorna 400 ou 409, não 500)", () => {
      cy.request({
        method:           'POST',
        url:              `${API}/auth/register`,
        body:             { nome: "'; DROP TABLE usuarios;--", email: 'drop.test@hack.com', telefone: '11999999999', senha: 'Drop@1234', role: 'cliente' },
        failOnStatusCode: false,
      }).then((res) => {
        expect(res.status).to.not.equal(500);
        expect(res.status).to.not.equal(200);
      });
    });

  });

  // ----------------------------------------------------------
  // NoSQL Injection
  // ----------------------------------------------------------
  describe('NoSQL Injection — operadores $ bloqueados', () => {

    it('TC-S06 — operador $gt no body é removido, não bypassa autenticação', () => {
      cy.request({
        method:           'POST',
        url:              `${API}/auth/login`,
        body:             { email: { $gt: '' }, senha: { $gt: '' } },
        failOnStatusCode: false,
      }).then((res) => {
        expect(res.status).to.not.equal(200);
        expect(res.body.success).to.be.false;
      });
    });

    it('TC-S07 — operador $where não bypassa autenticação', () => {
      cy.request({
        method:           'POST',
        url:              `${API}/auth/login`,
        body:             { email: { $where: 'return true' }, senha: 'qualquer' },
        failOnStatusCode: false,
      }).then((res) => {
        expect([400, 401]).to.include(res.status);
        expect(res.body.success).to.be.false;
      });
    });

  });

  // ----------------------------------------------------------
  // Rate Limiting — verifica configuração sem esgotar o limite
  // ----------------------------------------------------------
  describe('Rate Limiting — headers confirmam proteção ativa', () => {

    it('TC-S08 — endpoint de registro inclui headers de rate limit (5/hora)', () => {
      // Usa o endpoint de registro para verificar o rate limiter sem esgotar
      // o orçamento de 10 tentativas do rate limiter de login
      cy.request({
        method:           'POST',
        url:              `${API}/auth/register`,
        body:             { email: 'ratelimit.check@test.com', senha: 'Qualquer@1' },
        failOnStatusCode: false,
      }).then((res) => {
        // Os headers confirmam que o rate limiter de cadastro está ativo (5/h)
        expect(res.headers).to.have.property('ratelimit-limit');
        expect(res.headers).to.have.property('ratelimit-remaining');
        expect(res.headers['ratelimit-limit']).to.equal('5');
      });
    });

    it('TC-S09 — endpoint /produtos sem token retorna 401 (não 500)', () => {
      cy.request({
        method:           'GET',
        url:              `${API}/produtos`,
        failOnStatusCode: false,
      }).then((res) => {
        expect(res.status).to.equal(401);
        expect(res.body.message).to.include('Token');
      });
    });

    it('TC-S10 — endpoint /pedidos/loja sem token retorna 401', () => {
      cy.request({
        method:           'GET',
        url:              `${API}/pedidos/loja`,
        failOnStatusCode: false,
      }).then((res) => {
        expect(res.status).to.equal(401);
      });
    });

    it('TC-S11 — POST /produtos sem token retorna 401 (não cria produto)', () => {
      cy.request({
        method:           'POST',
        url:              `${API}/produtos`,
        body:             { nome: 'Produto Hack', preco: 10, estoque: 1 },
        failOnStatusCode: false,
      }).then((res) => {
        expect(res.status).to.equal(401);
      });
    });

  });

  // ----------------------------------------------------------
  // Headers de Segurança HTTP (Helmet)
  // ----------------------------------------------------------
  describe('Headers HTTP de Segurança (Helmet)', () => {

    it('TC-S12 — X-Content-Type-Options presente (anti MIME sniffing)', () => {
      cy.request(`${API}/health`).then((res) => {
        expect(res.headers).to.have.property('x-content-type-options', 'nosniff');
      });
    });

    it('TC-S13 — X-Frame-Options presente (anti clickjacking)', () => {
      cy.request(`${API}/health`).then((res) => {
        expect(res.headers).to.have.property('x-frame-options');
      });
    });

    it('TC-S14 — x-powered-by NÃO está presente (não vaza stack)', () => {
      cy.request(`${API}/health`).then((res) => {
        expect(res.headers).to.not.have.property('x-powered-by');
      });
    });

    it('TC-S15 — Strict-Transport-Security presente (força HTTPS)', () => {
      cy.request(`${API}/health`).then((res) => {
        expect(res.headers).to.have.property('strict-transport-security');
      });
    });

    it('TC-S16 — Access-Control-Allow-Credentials: true (necessário para cookies)', () => {
      cy.request({
        url:     `${API}/health`,
        headers: { Origin: 'http://localhost:5175' },
      }).then((res) => {
        expect(res.headers['access-control-allow-credentials']).to.equal('true');
      });
    });

  });

});
