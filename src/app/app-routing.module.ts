import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { AuthComponent } from './pages/auth/auth.component';
import { BookDetailComponent } from './pages/book-detail/book-detail.component';
import { DiaryComponent } from './pages/diary/diary.component';
import { FeedComponent } from './pages/feed/feed.component';
import { FriendComponent } from './pages/friend/friend.component';
import { FriendsComponent } from './pages/friends/friends.component';
import { HomeComponent } from './pages/home/home.component';
import { ListDetailComponent } from './pages/list-detail/list-detail.component';
import { ListsComponent } from './pages/lists/lists.component';
import { ProfileComponent } from './pages/profile/profile.component';
import { SearchComponent } from './pages/search/search.component';
import { ShelfComponent } from './pages/shelf/shelf.component';
import { authGuard } from './services/auth.guard';

// `title` é uma chave de tradução (ver I18nTitleStrategy)
const routes: Routes = [
  { path: '', component: HomeComponent, title: 'title.home' },
  { path: 'feed', component: FeedComponent, title: 'title.feed' },
  { path: 'buscar', component: SearchComponent, title: 'title.search' },
  { path: 'livro/:id', component: BookDetailComponent, title: 'title.book' },
  { path: 'estante', component: ShelfComponent, title: 'title.shelf' },
  { path: 'diario', component: DiaryComponent, title: 'title.diary' },
  { path: 'listas', component: ListsComponent, title: 'title.lists' },
  { path: 'listas/:id', component: ListDetailComponent, title: 'title.list' },
  { path: 'perfil', component: ProfileComponent, title: 'title.profile', canActivate: [authGuard] },
  { path: 'entrar', component: AuthComponent, title: 'title.auth' },
  { path: 'u/:id', component: FriendComponent, title: 'title.friend', data: { mode: 'user' } },
  { path: 'amigos', component: FriendsComponent, title: 'title.friends' },
  { path: 'amigos/:id', component: FriendComponent, title: 'title.friend', data: { mode: 'stored' } },
  { path: 'convite', component: FriendComponent, title: 'title.invite', data: { mode: 'preview' } },
  { path: '**', redirectTo: '' },
];

@NgModule({
  imports: [RouterModule.forRoot(routes, { scrollPositionRestoration: 'enabled' })],
  exports: [RouterModule],
})
export class AppRoutingModule {}
