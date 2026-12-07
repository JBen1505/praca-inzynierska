import { inject } from '@angular/core';
import { Routes, Router } from '@angular/router';
import { Dashboard } from './pages/dashboard/dashboard';
import { Editor } from './pages/editor/editor';
import { Flashcards } from './pages/flashcards/flashcards';
import { Quiz } from './pages/quiz/quiz';
import { Stats } from './pages/stats/stats';
import { Login } from './pages/login/login';
import { PublicDecks } from './pages/public-decks/public-decks';
import { Profile } from './pages/profile/profile';

const authGuard = () => {
  const router = inject(Router);
  if (localStorage.getItem('token')) {
    return true;
  }
  return router.parseUrl('/logowanie');
};

export const routes: Routes = [
  { path: '', component: Dashboard, canActivate: [authGuard] },
  { path: 'baza', component: PublicDecks, canActivate: [authGuard] },
  { path: 'edytor', component: Editor, canActivate: [authGuard] },
  { path: 'fiszki/:deckId', component: Flashcards, canActivate: [authGuard] },
  { path: 'quiz/:deckId', component: Quiz, canActivate: [authGuard] },
  { path: 'statystyki', component: Stats, canActivate: [authGuard] },
  { path: 'profil/:userId', component: Profile, canActivate: [authGuard] },
  { path: 'logowanie', component: Login },
  { path: '**', redirectTo: '' }
];