import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatCardModule } from '@angular/material/card';

import { NotFoundComponent } from './not-found.component';

describe('NotFoundComponent', () => {
  let component: NotFoundComponent;
  let fixture: ComponentFixture<NotFoundComponent>;
  let routerSpy: jasmine.SpyObj<Router>;

  beforeEach(async () => {
    const routerSpyObj = jasmine.createSpyObj('Router', ['navigate']);

    await TestBed.configureTestingModule({
      imports: [
        NotFoundComponent,
        NoopAnimationsModule,
        MatButtonModule,
        MatIconModule,
        MatCardModule
      ],
      providers: [
        { provide: Router, useValue: routerSpyObj }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(NotFoundComponent);
    component = fixture.componentInstance;
    routerSpy = TestBed.inject(Router) as jasmine.SpyObj<Router>;

    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should display 404 error message', () => {
    const compiled = fixture.nativeElement;
    
    expect(compiled.querySelector('h1').textContent).toBe('404');
    expect(compiled.querySelector('h2').textContent).toBe('Page Not Found');
    expect(compiled.querySelector('p').textContent).toContain('doesn\'t exist or has been moved');
  });

  it('should navigate to home when go home button is clicked', () => {
    component.goHome();
    
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/']);
  });

  it('should call history back when go back button is clicked', () => {
    spyOn(window.history, 'back');
    
    component.goBack();
    
    expect(window.history.back).toHaveBeenCalled();
  });

  it('should display home and back buttons', () => {
    const buttons = fixture.nativeElement.querySelectorAll('button');
    
    expect(buttons.length).toBe(2);
    expect(buttons[0].textContent.trim()).toContain('Go Home');
    expect(buttons[1].textContent.trim()).toContain('Go Back');
  });
});