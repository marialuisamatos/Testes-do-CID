// ============================================================
// TESTES DE DISPONIBILIDADE E RESILIÊNCIA
// ============================================================
describe('Disponibilidade e Resiliência', () => {

  // ----------------------------------------------------------
  // Banner Offline
  // ----------------------------------------------------------
  describe('Banner Offline', () => {

    it('exibe banner vermelho quando browser fica offline', () => {
      cy.visit('/login');

      // Simula perda de conexão
      cy.window().then((win) => {
        cy.stub(win.navigator, 'onLine').value(false);
        win.dispatchEvent(new Event('offline'));
      });

      cy.contains('Sem conexão com a internet').should('be.visible')
        .should('have.css', 'background-color', 'rgb(220, 38, 38)');
    });

    it('exibe banner verde "Conexão restaurada" ao voltar online', () => {
      cy.visit('/login');

      cy.window().then((win) => {
        cy.stub(win.navigator, 'onLine').value(false);
        win.dispatchEvent(new Event('offline'));
      });

      cy.contains('Sem conexão com a internet').should('be.visible');

      cy.window().then((win) => {
        cy.stub(win.navigator, 'onLine').value(true);
        win.dispatchEvent(new Event('online'));
      });

      cy.contains('Conexão restaurada').should('be.visible');
    });

    it('banner verde some após 3 segundos', () => {
      cy.visit('/login');

      cy.window().then((win) => {
        cy.stub(win.navigator, 'onLine').value(false);
        win.dispatchEvent(new Event('offline'));
      });
      cy.contains('Sem conexão com a internet').should('be.visible');

      cy.window().then((win) => {
        cy.stub(win.navigator, 'onLine').value(true);
        win.dispatchEvent(new Event('online'));
      });
      cy.contains('Conexão restaurada').should('be.visible');
      cy.wait(3500);
      cy.contains('Conexão restaurada').should('not.exist');
    });

  });

  // ----------------------------------------------------------
  // Timeout de Requisição
  // ----------------------------------------------------------
  describe('Timeout de Requisição', () => {

    it('API responde dentro de 10 segundos (timeout configurado)', () => {
      const start = Date.now();
      cy.request({
        url:    `${Cypress.env('apiUrl') || 'http://localhost:5000/api'}/health`,
        timeout: 10000,
      }).then((res) => {
        const elapsed = Date.now() - start;
        expect(res.status).to.equal(200);
        expect(elapsed).to.be.lessThan(10000);
      });
    });

  });

  // ----------------------------------------------------------
  // Health Check da API
  // ----------------------------------------------------------
  describe('Health Check', () => {

    it('GET /api/health retorna success:true com timestamp', () => {
      cy.request(`${Cypress.env('apiUrl') || 'http://localhost:5000/api'}/health`).then((res) => {
        expect(res.status).to.equal(200);
        expect(res.body.success).to.be.true;
        expect(res.body.ts).to.be.a('string');
        expect(new Date(res.body.ts).getTime()).to.not.be.NaN;
      });
    });

    it('rota inexistente retorna 404 com mensagem legível', () => {
      cy.request({
        url:              `${Cypress.env('apiUrl') || 'http://localhost:5000/api'}/rota-que-nao-existe`,
        failOnStatusCode: false,
      }).then((res) => {
        expect(res.status).to.equal(404);
        expect(res.body.success).to.be.false;
        expect(res.body.message).to.include('não encontrada');
      });
    });

  });

});
