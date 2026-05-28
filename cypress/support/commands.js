const API = Cypress.env('apiUrl') || 'http://localhost:5000/api';

// Loga via API: tenta login primeiro; se não existir registra e tenta de novo.
// Nunca tenta registrar se receber 429 (rate limit) — falha imediatamente com
// mensagem clara para não poluir o rate limit.
Cypress.Commands.add('loginViaApi', (email, senha, role = 'cliente') => {
  cy.request({
    method:           'POST',
    url:              `${API}/auth/login`,
    body:             { email, senha },
    failOnStatusCode: false,
  }).then((loginRes) => {
    if (loginRes.status === 200) {
      localStorage.setItem('@ecommerce:user', JSON.stringify(loginRes.body.user));
      return;
    }

    // Rate limit atingido — não tenta registrar, falha diretamente
    if (loginRes.status === 429) {
      throw new Error(
        `Rate limit atingido para login (429). Aguarde 15 minutos e rode os testes novamente.`
      );
    }

    // Usuário não existe — tenta registrar
    cy.request({
      method:           'POST',
      url:              `${API}/auth/register`,
      body:             { nome: 'Teste Cypress', email, telefone: '11999999999', senha, role },
      failOnStatusCode: false,
    }).then((regRes) => {
      if (regRes.status === 429) {
        throw new Error(
          `Rate limit atingido para registro (429). Aguarde 1 hora e rode os testes novamente.`
        );
      }

      cy.request({
        method: 'POST',
        url:    `${API}/auth/login`,
        body:   { email, senha },
      }).then((finalRes) => {
        localStorage.setItem('@ecommerce:user', JSON.stringify(finalRes.body.user));
      });
    });
  });
});

// Logout via API — limpa cookie no servidor
Cypress.Commands.add('logoutViaApi', () => {
  cy.request({ method: 'POST', url: `${API}/auth/logout`, failOnStatusCode: false });
  cy.clearAllCookies();
  localStorage.removeItem('@ecommerce:user');
});
