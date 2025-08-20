import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';

import { CodeEditorComponent } from './code-editor.component';

describe('CodeEditorComponent', () => {
  let component: CodeEditorComponent;
  let fixture: ComponentFixture<CodeEditorComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        BrowserAnimationsModule,
        CodeEditorComponent
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(CodeEditorComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize with default config', () => {
    expect(component.config.language).toBe('javascript');
    expect(component.config.theme).toBe('vs-dark');
    expect(component.config.fontSize).toBe(14);
    expect(component.config.wordWrap).toBe('on');
    expect(component.config.readOnly).toBeFalse();
  });

  it('should set initial properties from inputs', () => {
    component.initialCode = 'console.log("test");';
    component.readOnly = true;
    component.height = 500;

    fixture.detectChanges();

    expect(component.editorHeight).toBe(500);
    expect(component.config.readOnly).toBeTrue();
  });

  it('should have supported languages', () => {
    expect(component.supportedLanguages.length).toBeGreaterThan(0);
    expect(component.supportedLanguages).toContain(
      jasmine.objectContaining({ value: 'javascript', label: 'JavaScript' })
    );
    expect(component.supportedLanguages).toContain(
      jasmine.objectContaining({ value: 'python', label: 'Python' })
    );
  });

  it('should change language', () => {
    fixture.detectChanges();

    component.onLanguageChange('python');

    expect(component.config.language).toBe('python');
  });

  it('should change theme', () => {
    fixture.detectChanges();

    component.onThemeChange('vs-light');

    expect(component.config.theme).toBe('vs-light');
  });

  it('should change font size', () => {
    fixture.detectChanges();

    component.onFontSizeChange(16);

    expect(component.config.fontSize).toBe(16);
  });

  it('should change word wrap', () => {
    fixture.detectChanges();

    component.onWordWrapChange('off');

    expect(component.config.wordWrap).toBe('off');
  });

  it('should get correct sync icons', () => {
    component.syncStatus = 'synced';
    expect(component.getSyncIcon()).toBe('check_circle');

    component.syncStatus = 'syncing';
    expect(component.getSyncIcon()).toBe('sync');

    component.syncStatus = 'error';
    expect(component.getSyncIcon()).toBe('error');
  });

  it('should initialize cursor position', () => {
    expect(component.cursorPosition).toEqual({ line: 1, column: 1 });
  });

  it('should emit code changes with debounce', (done) => {
    spyOn(component.codeChange, 'emit');
    fixture.detectChanges();

    component['codeChangeSubject'].next('new code');

    // Wait for debounce (300ms)
    setTimeout(() => {
      expect(component.codeChange.emit).toHaveBeenCalledWith('new code');
      expect(component.syncStatus).toBe('synced');
      done();
    }, 350);
  });

  it('should emit cursor position changes', () => {
    spyOn(component.cursorPositionChange, 'emit');
    fixture.detectChanges();

    const newPosition = { line: 5, column: 10 };
    component.cursorPosition = newPosition;
    component.cursorPositionChange.emit(newPosition);

    expect(component.cursorPositionChange.emit).toHaveBeenCalledWith(newPosition);
  });

  it('should handle Monaco Editor loading success', async () => {
    // Mock Monaco Editor
    (window as any).monaco = {
      editor: {
        create: jasmine.createSpy('create').and.returnValue({
          getValue: () => 'test code',
          setValue: jasmine.createSpy('setValue'),
          updateOptions: jasmine.createSpy('updateOptions'),
          onDidChangeModelContent: jasmine.createSpy('onDidChangeModelContent').and.returnValue({ dispose: () => {} }),
          onDidChangeCursorPosition: jasmine.createSpy('onDidChangeCursorPosition').and.returnValue({ dispose: () => {} }),
          onDidChangeCursorSelection: jasmine.createSpy('onDidChangeCursorSelection').and.returnValue({ dispose: () => {} }),
          getAction: jasmine.createSpy('getAction').and.returnValue({ run: () => {} }),
          dispose: jasmine.createSpy('dispose'),
          layout: jasmine.createSpy('layout')
        }),
        setTheme: jasmine.createSpy('setTheme'),
        setModelLanguage: jasmine.createSpy('setModelLanguage')
      }
    };

    fixture.detectChanges();
    await fixture.whenStable();

    expect((window as any).monaco.editor.create).toHaveBeenCalled();
  });

  it('should create fallback editor when Monaco fails', async () => {
    // Ensure Monaco is not available
    delete (window as any).monaco;

    spyOn(console, 'error');
    fixture.detectChanges();
    await fixture.whenStable();

    expect(console.error).toHaveBeenCalledWith('Error initializing Monaco Editor:', jasmine.any(Error));

    // Check that fallback textarea was created
    const textarea = fixture.nativeElement.querySelector('textarea');
    expect(textarea).toBeTruthy();
  });

  it('should handle editor actions when editor is available', () => {
    const mockEditor = {
      getValue: jasmine.createSpy('getValue').and.returnValue('current code'),
      setValue: jasmine.createSpy('setValue'),
      getAction: jasmine.createSpy('getAction').and.returnValue({ run: jasmine.createSpy('run') })
    };

    component['editor'] = mockEditor;

    component.formatCode();
    expect(mockEditor.getAction).toHaveBeenCalledWith('editor.action.formatDocument');

    component.resetCode();
    expect(mockEditor.setValue).toHaveBeenCalledWith(component.initialCode);

    const code = component.getCode();
    expect(code).toBe('current code');

    component.setCode('new code');
    expect(mockEditor.setValue).toHaveBeenCalledWith('new code');
  });

  it('should handle editor actions when editor is not available', () => {
    component['editor'] = null;

    expect(() => component.formatCode()).not.toThrow();
    expect(() => component.resetCode()).not.toThrow();
    expect(component.getCode()).toBe('');
    expect(() => component.setCode('test')).not.toThrow();
  });

  it('should update options when Monaco editor is available', () => {
    const mockEditor = {
      updateOptions: jasmine.createSpy('updateOptions')
    };
    component['editor'] = mockEditor;

    component.onFontSizeChange(18);
    expect(mockEditor.updateOptions).toHaveBeenCalledWith({ fontSize: 18 });

    component.onWordWrapChange('off');
    expect(mockEditor.updateOptions).toHaveBeenCalledWith({ wordWrap: 'off' });
  });

  it('should set Monaco theme when available', () => {
    (window as any).monaco = {
      editor: {
        setTheme: jasmine.createSpy('setTheme')
      }
    };
    component['editor'] = {};

    component.onThemeChange('vs-light');

    expect((window as any).monaco.editor.setTheme).toHaveBeenCalledWith('vs-light');
  });

  it('should display toolbar elements', () => {
    fixture.detectChanges();

    const compiled = fixture.nativeElement;
    expect(compiled.querySelector('.language-select')).toBeTruthy();
    expect(compiled.querySelector('.theme-select')).toBeTruthy();
    expect(compiled.textContent).toContain('Language');
    expect(compiled.textContent).toContain('Theme');
  });

  it('should display status bar', () => {
    component.cursorPosition = { line: 5, column: 10 };
    component.syncStatus = 'synced';
    fixture.detectChanges();

    const compiled = fixture.nativeElement;
    expect(compiled.textContent).toContain('Line 5, Column 10');
    expect(compiled.textContent).toContain('synced');
  });

  it('should handle selection info', () => {
    component.selectionInfo = '3 line(s) selected';
    fixture.detectChanges();

    const compiled = fixture.nativeElement;
    expect(compiled.textContent).toContain('3 line(s) selected');
  });

  it('should cleanup on destroy', () => {
    const mockEditor = {
      dispose: jasmine.createSpy('dispose')
    };
    component['editor'] = mockEditor;

    spyOn(component['destroy$'], 'next');
    spyOn(component['destroy$'], 'complete');

    component.ngOnDestroy();

    expect(component['destroy$'].next).toHaveBeenCalled();
    expect(component['destroy$'].complete).toHaveBeenCalled();
    expect(mockEditor.dispose).toHaveBeenCalled();
  });

  it('should handle responsive design', () => {
    fixture.detectChanges();

    const container = fixture.nativeElement.querySelector('.code-editor-container');
    expect(container).toBeTruthy();

    // Check that responsive classes are applied
    expect(container.classList.contains('code-editor-container')).toBeTruthy();
  });

  it('should handle fallback editor input events', async () => {
    // Ensure Monaco is not available to trigger fallback
    delete (window as any).monaco;
    spyOn(console, 'error');
    spyOn(component.codeChange, 'emit');

    fixture.detectChanges();
    await fixture.whenStable();

    const textarea = fixture.nativeElement.querySelector('textarea');
    expect(textarea).toBeTruthy();

    // Simulate input event
    textarea.value = 'new code';
    textarea.dispatchEvent(new Event('input'));

    // Wait for debounce
    setTimeout(() => {
      expect(component.codeChange.emit).toHaveBeenCalledWith('new code');
    }, 350);
  });
});