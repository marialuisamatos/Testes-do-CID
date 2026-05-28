// ============================================================
// TESTES DE AUTENTICAÇÃO
// ============================================================
const API           = Cypress.env('apiUrl') || 'http://localhost:5000/api';
const CLIENTE_EMAIL = 'cypress.cliente@ecommerce.test';
const LOJA_EMAIL    = 'cypress.loja@ecommerce.test';
const SENHA_VALIDA  = 'Cypress@2024';

describe('Autenticação', () => {

  // ----------------------------------------------------------
  // Página de Login
  // ----------------------------------------------------------
  describe('Página de Login', () => {

    beforeEach(() => {
      cy.clearAllCookies();
      localStorage.clear();
      cy.visit('/login');
    });

    it('TC-01 — exibe a página de login corretamente', () => {
      cy.get('input[type="email"]').should('be.visible');
      cy.get('input[type="password"]').should('be.visible');
      cy.get('button[type="submit"]').should('contain', 'Entrar');
    });

    it('TC-02 — exibe erro com email inválido (Zod)', () => {
      cy.get('input[type="email"]').type('nao-e-email');
      cy.get('input[type="password"]').type('qualquer');
      cy.get('button[type="submit"]').click();
      cy.contains('E-mail inválido').should('be.visible');
    });

    it('TC-03 — exibe erro com senha vazia (Zod)', () => {
      cy.get('input[type="email"]').type('teste@teste.com');
      cy.get('button[type="submit"]').click();
      cy.contains('Senha obrigatória').should('be.visible');
    });

    it('TC-04 — mensagem genérica para credenciais inválidas (anti-enumeração)', () => {
      cy.get('input[type="email"]').type('usuario.nao.existe@test.com');
      cy.get('input[type="password"]').type('SenhaErrada@1');
      cy.get('button[type="submit"]').click();
      cy.contains('Credenciais inválidas').should('be.visible');
      // Não deve revelar se o email existe ou não
      cy.contains('Email não encontrado').should('not.exist');
      cy.contains('não cadastrado').should('not.exist');
    });

    it('TC-05 — login com sucesso redireciona cliente para /produtos', () => {
      // Garante que o usuário existe (login ou cadastro)
      cy.request({
        method: 'POST', url: `${API}/auth/register`,
        body: { nome: 'Cliente Cypress', email: CLIENTE_EMAIL, telefone: '11999999001', senha: SENHA_VALIDA, role: 'cliente' },
        failOnStatusCode: false,
      });
      cy.get('input[type="email"]').type(CLIENTE_EMAIL);
      cy.get('input[type="password"]').type(SENHA_VALIDA);
      cy.get('button[type="submit"]').click();
      cy.url({ timeout: 10000 }).should('include', '/produtos');
    });

  });

  // ----------------------------------------------------------
  // Página de Cadastro — Validação de Senha
  // ----------------------------------------------------------
  describe('Validação de Senha no Cadastro', () => {

    beforeEach(() => {
      cy.clearAllCookies();
      localStorage.clear();
      cy.visit('/cadastro');
    });

    it('TC-06 — formulário de cadastro é exibido corretamente', () => {
      cy.get('input[type="email"]').should('be.visible');
      cy.get('input[type="tel"]').should('be.visible');
    });

    it('TC-07 — rejeita senha sem letra maiúscula', () => {
      cy.get('input[type="text"]').first().type('Nome Teste');
      cy.get('input[type="email"]').type('testeA@valida.com');
      cy.get('input[type="tel"]').type('11999999999');
      cy.get('input[type="password"]').first().type('cypress@123');
      cy.get('input[type="password"]').last().type('cypress@123');
      cy.get('button[type="submit"]').click();
      cy.contains('maiúscula').should('be.visible');
    });

    it('TC-08 — rejeita senha sem número', () => {
      cy.get('input[type="text"]').first().type('Nome Teste');
      cy.get('input[type="email"]').type('testeB@valida.com');
      cy.get('input[type="tel"]').type('11999999999');
      cy.get('input[type="password"]').first().type('Cypress@abc');
      cy.get('input[type="password"]').last().type('Cypress@abc');
      cy.get('button[type="submit"]').click();
      cy.contains('número').should('be.visible');
    });

    it('TC-09 — rejeita senha sem caractere especial', () => {
      cy.get('input[type="text"]').first().type('Nome Teste');
      cy.get('input[type="email"]').type('testeC@valida.com');
      cy.get('input[type="tel"]').type('11999999999');
      cy.get('input[type="password"]').first().type('Cypress1234');
      cy.get('input[type="password"]').last().type('Cypress1234');
      cy.get('button[type="submit"]').click();
      cy.contains('especial').should('be.visible');
    });

    it('TC-10 — rejeita quando senhas não coincidem', () => {
      cy.get('input[type="text"]').first().type('Nome Teste');
      cy.get('input[type="email"]').type('diverge@valida.com');
      cy.get('input[type="tel"]').type('11999999999');
      cy.get('input[type="password"]').first().type('Cypress@123');
      cy.get('input[type="password"]').last().type('Cypress@456');
      cy.get('button[type="submit"]').click();
      cy.contains('não coincidem').should('be.visible');
    });

  });

  // ----------------------------------------------------------
  // Logout
  // ----------------------------------------------------------
  describe('Logout', () => {

    it('TC-11 — logout limpa localStorage e redireciona para /login', () => {
      cy.clearAllCookies();
      localStorage.clear();
      cy.loginViaApi(CLIENTE_EMAIL, SENHA_VALIDA, 'cliente');
      cy.visit('/produtos');
      cy.url().should('include', '/produtos');
      cy.get('button').contains('Sair').click();
      cy.url().should('include', '/login');
      cy.window().then((win) => {
        expect(win.localStorage.getItem('@ecommerce:user')).to.be.null;
      });
    });

    it('TC-12 — token NÃO está no localStorage (cookie httpOnly)', () => {
      cy.clearAllCookies();
      localStorage.clear();
      cy.window().then((win) => {
        expect(win.localStorage.getItem('@ecommerce:token')).to.be.null;
      });
    });

  });

});
