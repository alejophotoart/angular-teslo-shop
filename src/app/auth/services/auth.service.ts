import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { AuthResponse } from '@auth/interfaces/auth-response.interface';
import { User } from '@auth/interfaces/user.interface';
import { catchError, map, Observable, of, tap } from 'rxjs';
import { environment } from 'src/environments/environment';

type AuthStatus = 'checking' | 'authenticated' | 'not-authenticated'

const baseUrl = environment.baseUrl

@Injectable({providedIn: 'root'})
export class AuthService {

    private _authStatus = signal<AuthStatus>('checking')
    private _user = signal<User | null>(null)
    private _token = signal<string | null>(localStorage.getItem('token'))

    private http = inject(HttpClient)

    checkStatusResource = rxResource({
        loader: () => this.checkStatus()
    })

    authStatus = computed<AuthStatus>(() => {

        if (this._authStatus() === 'checking') return 'checking'
        
        if (this._user()) {
            return 'authenticated'
        }

        return 'not-authenticated'
    })

    user = computed(() => this._user())
    token = computed(() => this._token())
    isAdmin = computed(() => this._user()?.roles.includes('admin') ?? false)

    private checkStatusCache = new Map<string, boolean>()

    login(email: string, password: string): Observable<boolean> {
        return this.http.post<AuthResponse>(`${baseUrl}/auth/login`, {
            email,
            password
        }).pipe(
            map((resp) => this.handleAuthSucess(resp)),
            catchError((error: any) => this.handleAuthError(error))
        )
    }

    register( fullName: string, email: string, password: string ) {
        return this.http.post<AuthResponse>(`${baseUrl}/auth/register`, {
            fullName,
            email,
            password
        }).pipe(
            map((resp) => this.handleAuthSucess(resp)),
            catchError((error: any) => this.handleAuthError(error))
        )
    }

    checkStatus(): Observable<boolean> {
        const token = localStorage.getItem('token')

        if (!token) {
            console.log("checkStatus | No existe token");
            this.logout()
            return of(false)
        }

        if ( this.checkStatusCache.has(token) ) {
            return of(this.checkStatusCache.get(token)!)
        }
        
        return this.http.get<AuthResponse>(`${baseUrl}/auth/check-status`, {
            // headers: {
            //     Authorization: `Bearer ${token}`
            // }
        }).pipe(
            tap(({token}) => this.checkStatusCache.set(token, true)),
            map((resp) => this.handleAuthSucess(resp)),
            catchError((error: any) => this.handleAuthError(error))
        )

    }

    logout() {
        this._token.set(null)
        this._user.set(null)
        this._authStatus.set('not-authenticated')

        // TODO: Revertir
        localStorage.removeItem('token')
    }
    
    private handleAuthSucess({ user, token }: AuthResponse) {
        this._user.set(user)
        this._authStatus.set('authenticated')
        this._token.set(token)
    
        localStorage.setItem('token', token)

        return true
    }

    private handleAuthError( error: any ) {
        this.logout()
        return of(false)
    }
}