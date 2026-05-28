// ============================================================
// TESTES DE ROTAS PROTEGIDAS
// ============================================================
const API           = Cypress.env('apiUrl') || 'http://localhost:5000/api';
const CLIENTE_EMAIL = 'cypress.cliente@ecommerce.test';
const LOJA_EMAIL    = 'cypress.loja@ecommerce.test';
const SENHA         = 'Cypress@2024';

describe('Rotas Protegidas', () => {

  // Garante que o usuário loja existe antes das sessões autenticadas.
  // Sem isso loginViaApi precisaria de 2 chamadas ao /auth/login (tentativa + pós-registro),
  // esgotando o rate limit de 10/15min antes do fim da suite.
  before(() => {
    cy.request({
      method:           'POST',
      url:              `${API}/auth/register`,
      body:             { nome: 'Loja Cypress', email: LOJA_EMAIL, telefone: '11999999002', senha: SENHA, role: 'loja' },
      failOnStatusCode: false, // 409 se já existir — esperado nas re-execuções
    });
  });

  // ----------------------------------------------------------
  // Sem autenticação — todas devem redirecionar para /login
  // ----------------------------------------------------------
  describe('Sem autenticação — redireciona para /login', () => {

    beforeEach(() => {
      cy.clearAllCookies();
      localStorage.clear();
    });

    it('TC-13 — /produtos redireciona para /login', () => {
      cy.visit('/produtos');
      cy.url().should('include', '/login');
    });

    it('TC-14 — /cliente/carrinho redireciona para /login', () => {
      cy.visit('/cliente/carrinho');
      cy.url().should('include', '/login');
    });

    it('TC-15 — /cliente/pedidos redireciona para /login', () => {
      cy.visit('/cliente/pedidos');
      cy.url().should('include', '/login');
    });

    it('TC-16 — /loja/dashboard redireciona para /login', () => {
      cy.visit('/loja/dashboard');
      cy.url().should('include', '/login');
    });

    it('TC-17 — /loja/produtos redireciona para /login', () => {
      cy.visit('/loja/produtos');
      cy.url().should('include', '/login');
    });

    it('TC-18 — /loja/produtos/novo redireciona para /login', () => {
      cy.visit('/loja/produtos/novo');
      cy.url().should('include', '/login');
    });

  });

  // ----------------------------------------------------------
  // Isolamento por Role — CLIENTE
  // ----------------------------------------------------------
  describe('Cliente não acessa área da Loja', () => {

    beforeEach(() => {
      // cy.session armazena cookies + localStorage após o primeiro login
      // e os restaura nos testes seguintes sem consumir créditos do rate limiter
      cy.session(['cliente', CLIENTE_EMAIL], () => {
        cy.loginViaApi(CLIENTE_EMAIL, SENHA, 'cliente');
      });
    });

    it('TC-19 — cliente acessa /produtos normalmente', () => {
      cy.visit('/produtos');
      cy.url().should('include', '/produtos').and('not.include', '/login');
    });

    it('TC-20 — cliente em /loja/dashboard é redirecionado para /produtos', () => {
      cy.visit('/loja/dashboard');
      cy.url().should('include', '/produtos');
      cy.url().should('not.include', '/loja');
    });

    it('TC-21 — cliente em /loja/produtos é redirecionado para /produtos', () => {
      cy.visit('/loja/produtos');
      cy.url().should('include', '/produtos').and('not.include', '/loja');
    });

  });

  // ----------------------------------------------------------
  // Isolamento por Role — LOJA
  // ----------------------------------------------------------
  describe('Loja não acessa área do Cliente', () => {

    beforeEach(() => {
      cy.session(['loja', LOJA_EMAIL], () => {
        cy.loginViaApi(LOJA_EMAIL, SENHA, 'loja');
      });
    });

    it('TC-22 — loja acessa /loja/dashboard normalmente', () => {
      cy.visit('/loja/dashboard');
      cy.url().should('include', '/loja/dashboard');
    });

    it('TC-23 — loja em /cliente/carrinho é redirecionada para /loja/dashboard', () => {
      cy.visit('/cliente/carrinho');
      cy.url().should('include', '/loja/dashboard').and('not.include', '/carrinho');
    });

    it('TC-24 — loja em /cliente/pedidos é redirecionada para /loja/dashboard', () => {
      cy.visit('/cliente/pedidos');
      cy.url().should('include', '/loja/dashboard').and('not.include', '/pedidos');
    });

  });

  // ----------------------------------------------------------
  // Persistência de Rota (Disponibilidade)
  // ----------------------------------------------------------
  describe('Persistência de rota — disponibilidade offline', () => {

    beforeEach(() => {
      cy.session(['cliente', CLIENTE_EMAIL], () => {
        cy.loginViaApi(CLIENTE_EMAIL, SENHA, 'cliente');
      });
    });

    it('TC-25 — última rota é salva no localStorage ao navegar', () => {
      cy.visit('/produtos');
      cy.url().should('include', '/produtos');
      cy.window().then((win) => {
        expect(win.localStorage.getItem('@ecommerce:lastRoute')).to.equal('/produtos');
      });
    });

    it('TC-26 — logout remove a rota salva do localStorage', () => {
      cy.visit('/produtos');
      cy.get('button').contains('Sair').click();
      cy.window().then((win) => {
        expect(win.localStorage.getItem('@ecommerce:lastRoute')).to.be.null;
      });
    });

  });

});
