import { PageColorDirective } from './shared/page-color.directive';
import { RevealDirective } from './shared/reveal.directive';
import { ShelfFillDirective } from './shared/shelf-fill.directive';
import { CursorTrailComponent } from './shared/cursor-trail/cursor-trail.component';
import { ConfirmDialogComponent } from './shared/confirm-dialog/confirm-dialog.component';
import { StarfieldComponent } from './shared/starfield/starfield.component';
import { provideHttpClient, withInterceptorsFromDi, withXhr } from '@angular/common/http';
import { NgModule, provideZoneChangeDetection } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { BrowserModule } from '@angular/platform-browser';
import { TitleStrategy } from '@angular/router';

import { AppRoutingModule } from './app-routing.module';
import { AppComponent } from './app.component';
import { I18nTitleStrategy } from './i18n/i18n-title.strategy';
import { PluralPipe, TranslatePipe } from './i18n/translate.pipe';
import { NavBarComponent } from './nav-bar/nav-bar.component';
import { AuthComponent } from './pages/auth/auth.component';
import { BookDetailComponent } from './pages/book-detail/book-detail.component';
import { DiaryComponent } from './pages/diary/diary.component';
import { FriendComponent } from './pages/friend/friend.component';
import { FriendsComponent } from './pages/friends/friends.component';
import { HomeComponent } from './pages/home/home.component';
import { ListDetailComponent } from './pages/list-detail/list-detail.component';
import { ListsComponent } from './pages/lists/lists.component';
import { FeedComponent } from './pages/feed/feed.component';
import { ProfileComponent } from './pages/profile/profile.component';
import { SearchComponent } from './pages/search/search.component';
import { ShelfComponent } from './pages/shelf/shelf.component';
import { BookCardComponent } from './shared/book-card/book-card.component';
import { ReadingGoalComponent } from './shared/reading-goal/reading-goal.component';
import { ReviewCardComponent } from './shared/review-card/review-card.component';
import { StarRatingComponent } from './shared/star-rating/star-rating.component';
import { SynopsisComponent } from './shared/synopsis/synopsis.component';
import { BookTitlePipe } from './shared/book-title.pipe';
import { SpicePipe, StarsPipe } from './shared/stars.pipe';

@NgModule({ declarations: [
        AppComponent,
        NavBarComponent,
        HomeComponent,
        SearchComponent,
        BookDetailComponent,
        ShelfComponent,
        DiaryComponent,
        ListsComponent,
        ListDetailComponent,
        FriendsComponent,
        FriendComponent,
        ProfileComponent,
        FeedComponent,
        AuthComponent,
        BookCardComponent,
        StarRatingComponent,
        ReadingGoalComponent,
        ReviewCardComponent,
        SynopsisComponent,
        StarsPipe,
        SpicePipe,
        BookTitlePipe,
        TranslatePipe,
        PluralPipe,
        PageColorDirective,
        RevealDirective,
        ShelfFillDirective,
        CursorTrailComponent,
        StarfieldComponent,
        ConfirmDialogComponent,
    ],
    bootstrap: [AppComponent], imports: [BrowserModule, ReactiveFormsModule, AppRoutingModule], providers: [
        // O app atualiza a tela via zone.js (o padrão do Angular 21+ é sem zone)
        provideZoneChangeDetection(),
        { provide: TitleStrategy, useClass: I18nTitleStrategy },
        provideHttpClient(withXhr(), withInterceptorsFromDi()),
    ] })
export class AppModule {}
