import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from './auth.service';
import { MicrosoftAuth } from './microsoft-auth';
import { microsoftAuthInterceptor } from './microsoft-auth.interceptor';

describe('microsoftAuthInterceptor', () => {
  let token: string | null;

  beforeEach(() => {
    token = 'jeton';
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([microsoftAuthInterceptor])),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { currentUser: signal(null) } },
        { provide: MicrosoftAuth, useValue: { token: () => Promise.resolve(token) } },
      ],
    });
  });

  const flush = () => new Promise((resolve) => setTimeout(resolve));

  it("ajoute le jeton Microsoft aux appels de l'API", async () => {
    TestBed.inject(HttpClient).get('/api/me').subscribe();
    await flush();
    const req = TestBed.inject(HttpTestingController).expectOne('/api/me');
    expect(req.request.headers.get('Authorization')).toBe('Bearer jeton');
  });

  it("n'ajoute rien sans connexion, ni hors de l'API", async () => {
    token = null;
    TestBed.inject(HttpClient).get('/api/me').subscribe();
    TestBed.inject(HttpClient).get('/assets/logo.svg').subscribe();
    await flush();
    const http = TestBed.inject(HttpTestingController);
    expect(http.expectOne('/api/me').request.headers.has('Authorization')).toBe(false);
    expect(http.expectOne('/assets/logo.svg').request.headers.has('Authorization')).toBe(false);
  });
});
