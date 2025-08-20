import { Component, OnInit, OnDestroy, ViewChild, ElementRef, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatSelectModule } from '@angular/material/select';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatMenuModule } from '@angular/material/menu';
import { Subject, takeUntil, debounceTime } from 'rxjs';

import { CodeEditorConfig, CodeSnippet } from '../../../../core/models/interview.models';

// Monaco Editor types (would be imported from monaco-editor in real implementation)
declare var monaco: any;

@Component({
  selector: 'app-code-editor',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatSelectModule,
    MatFormFieldModule,
    MatButtonModule,
    MatIconModule,
    MatTooltipModule,
    MatMenuModule
  ],
  template: `
    <div class="code-editor-container">
      <div class="editor-toolbar">
        <div class="toolbar-left">
          <mat-form-field appearance="outline" class="language-select">
            <mat-label>Language</mat-label>
            <mat-select 
              [value]="config.language" 
              (selectionChange)="onLanguageChange($event.value)">
              <mat-option *ngFor="let lang of supportedLanguages" [value]="lang.value">
                {{ lang.label }}
              </mat-option>
            </mat-select>
          </mat-form-field>

          <mat-form-field appearance="outline" class="theme-select">
            <mat-label>Theme</mat-label>
            <mat-select 
              [value]="config.theme" 
              (selectionChange)="onThemeChange($event.value)">
              <mat-option value="vs-dark">Dark</mat-option>
              <mat-option value="vs-light">Light</mat-option>
            </mat-select>
          </mat-form-field>
        </div>

        <div class="toolbar-right">
          <button 
            mat-icon-button 
            (click)="formatCode()"
            matTooltip="Format code">
            <mat-icon>code</mat-icon>
          </button>

          <button 
            mat-icon-button 
            (click)="resetCode()"
            matTooltip="Reset code">
            <mat-icon>refresh</mat-icon>
          </button>

          <button 
            mat-icon-button 
            [matMenuTriggerFor]="settingsMenu"
            matTooltip="Settings">
            <mat-icon>settings</mat-icon>
          </button>
        </div>
      </div>

      <div class="editor-content">
        <div 
          #editorContainer 
          class="monaco-editor-container"
          [style.height.px]="editorHeight">
        </div>

        <div class="editor-status">
          <div class="status-left">
            <span class="cursor-position">Line {{ cursorPosition.line }}, Column {{ cursorPosition.column }}</span>
            <span class="selection-info" *ngIf="selectionInfo">{{ selectionInfo }}</span>
          </div>
          <div class="status-right">
            <span class="sync-status" [class]="syncStatus">
              <mat-icon>{{ getSyncIcon() }}</mat-icon>
              {{ syncStatus }}
            </span>
          </div>
        </div>
      </div>

      <!-- Settings Menu -->
      <mat-menu #settingsMenu="matMenu">
        <div class="settings-menu-content" (click)="$event.stopPropagation()">
          <h4>Editor Settings</h4>
          
          <div class="setting-item">
            <label>Font Size</label>
            <mat-form-field appearance="outline">
              <mat-select 
                [value]="config.fontSize" 
                (selectionChange)="onFontSizeChange($event.value)">
                <mat-option [value]="12">12px</mat-option>
                <mat-option [value]="14">14px</mat-option>
                <mat-option [value]="16">16px</mat-option>
                <mat-option [value]="18">18px</mat-option>
                <mat-option [value]="20">20px</mat-option>
              </mat-select>
            </mat-form-field>
          </div>

          <div class="setting-item">
            <label>Word Wrap</label>
            <mat-form-field appearance="outline">
              <mat-select 
                [value]="config.wordWrap" 
                (selectionChange)="onWordWrapChange($event.value)">
                <mat-option value="on">On</mat-option>
                <mat-option value="off">Off</mat-option>
              </mat-select>
            </mat-form-field>
          </div>
        </div>
      </mat-menu>
    </div>
  `,
  styles: [`
    .code-editor-container {
      display: flex;
      flex-direction: column;
      height: 100%;
      background: #fff;
      border-radius: 8px;
      overflow: hidden;
      box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
    }

    .editor-toolbar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 8px 16px;
      background: #f5f5f5;
      border-bottom: 1px solid #e0e0e0;
      min-height: 64px;
    }

    .toolbar-left {
      display: flex;
      align-items: center;
      gap: 16px;
    }

    .toolbar-right {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .language-select,
    .theme-select {
      min-width: 120px;
    }

    .language-select mat-form-field,
    .theme-select mat-form-field {
      font-size: 14px;
    }

    .editor-content {
      flex: 1;
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }

    .monaco-editor-container {
      flex: 1;
      width: 100%;
      overflow: hidden;
    }

    .editor-status {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 8px 16px;
      background: #f8f9fa;
      border-top: 1px solid #e0e0e0;
      font-size: 12px;
      color: #666;
    }

    .status-left {
      display: flex;
      align-items: center;
      gap: 16px;
    }

    .status-right {
      display: flex;
      align-items: center;
    }

    .sync-status {
      display: flex;
      align-items: center;
      gap: 4px;
    }

    .sync-status mat-icon {
      font-size: 16px;
      height: 16px;
      width: 16px;
    }

    .sync-status.synced mat-icon {
      color: #4caf50;
    }

    .sync-status.syncing mat-icon {
      color: #ff9800;
    }

    .sync-status.error mat-icon {
      color: #f44336;
    }

    .settings-menu-content {
      padding: 16px;
      min-width: 200px;
    }

    .settings-menu-content h4 {
      margin: 0 0 16px 0;
      color: #333;
      font-size: 14px;
      font-weight: 500;
    }

    .setting-item {
      margin-bottom: 16px;
    }

    .setting-item label {
      display: block;
      margin-bottom: 8px;
      font-size: 12px;
      color: #666;
      font-weight: 500;
    }

    .setting-item mat-form-field {
      width: 100%;
    }

    /* Responsive design */
    @media (max-width: 768px) {
      .editor-toolbar {
        flex-direction: column;
        gap: 8px;
        padding: 12px;
      }

      .toolbar-left,
      .toolbar-right {
        width: 100%;
        justify-content: space-between;
      }

      .language-select,
      .theme-select {
        min-width: 100px;
      }
    }
  `]
})
export class CodeEditorComponent implements OnInit, OnDestroy {
  @ViewChild('editorContainer', { static: true }) editorContainer!: ElementRef;
  
  @Input() initialCode = '';
  @Input() readOnly = false;
  @Input() height = 400;
  @Output() codeChange = new EventEmitter<string>();
  @Output() cursorPositionChange = new EventEmitter<{ line: number; column: number }>();

  config: CodeEditorConfig = {
    language: 'javascript',
    theme: 'vs-dark',
    readOnly: false,
    fontSize: 14,
    wordWrap: 'on'
  };

  supportedLanguages = [
    { value: 'javascript', label: 'JavaScript' },
    { value: 'typescript', label: 'TypeScript' },
    { value: 'python', label: 'Python' },
    { value: 'java', label: 'Java' },
    { value: 'csharp', label: 'C#' },
    { value: 'cpp', label: 'C++' },
    { value: 'c', label: 'C' },
    { value: 'go', label: 'Go' },
    { value: 'rust', label: 'Rust' },
    { value: 'php', label: 'PHP' },
    { value: 'ruby', label: 'Ruby' },
    { value: 'sql', label: 'SQL' },
    { value: 'html', label: 'HTML' },
    { value: 'css', label: 'CSS' },
    { value: 'json', label: 'JSON' },
    { value: 'xml', label: 'XML' },
    { value: 'yaml', label: 'YAML' },
    { value: 'markdown', label: 'Markdown' }
  ];

  cursorPosition = { line: 1, column: 1 };
  selectionInfo = '';
  syncStatus: 'synced' | 'syncing' | 'error' = 'synced';
  editorHeight = 400;

  private editor: any;
  private codeChangeSubject = new Subject<string>();
  private destroy$ = new Subject<void>();

  constructor() {}

  ngOnInit(): void {
    this.editorHeight = this.height;
    this.config.readOnly = this.readOnly;
    
    // Setup debounced code change emission
    this.codeChangeSubject
      .pipe(
        debounceTime(300),
        takeUntil(this.destroy$)
      )
      .subscribe(code => {
        this.codeChange.emit(code);
        this.syncStatus = 'synced';
      });

    this.initializeEditor();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    
    if (this.editor) {
      this.editor.dispose();
    }
  }

  private async initializeEditor(): Promise<void> {
    try {
      // In a real implementation, you would load Monaco Editor here
      // For now, we'll simulate the editor initialization
      await this.loadMonacoEditor();
      
      this.editor = monaco.editor.create(this.editorContainer.nativeElement, {
        value: this.initialCode,
        language: this.config.language,
        theme: this.config.theme,
        readOnly: this.config.readOnly,
        fontSize: this.config.fontSize,
        wordWrap: this.config.wordWrap,
        automaticLayout: true,
        minimap: { enabled: false },
        scrollBeyondLastLine: false,
        renderLineHighlight: 'line',
        selectOnLineNumbers: true,
        roundedSelection: false,
        cursorStyle: 'line',
        cursorBlinking: 'blink',
        folding: true,
        lineNumbers: 'on',
        glyphMargin: false
      });

      this.setupEditorEventHandlers();
      
    } catch (error) {
      console.error('Error initializing Monaco Editor:', error);
      this.createFallbackEditor();
    }
  }

  private async loadMonacoEditor(): Promise<void> {
    // In a real implementation, you would dynamically load Monaco Editor
    // This is a placeholder for the actual Monaco Editor loading logic
    return new Promise((resolve) => {
      if (typeof monaco !== 'undefined') {
        resolve();
        return;
      }

      // Simulate loading Monaco Editor
      setTimeout(() => {
        // Mock Monaco Editor object for demonstration
        (window as any).monaco = {
          editor: {
            create: (container: HTMLElement, options: any) => ({
              getValue: () => this.initialCode,
              setValue: (value: string) => {},
              updateOptions: (options: any) => {},
              onDidChangeModelContent: (callback: Function) => ({ dispose: () => {} }),
              onDidChangeCursorPosition: (callback: Function) => ({ dispose: () => {} }),
              onDidChangeCursorSelection: (callback: Function) => ({ dispose: () => {} }),
              getAction: (actionId: string) => ({ run: () => {} }),
              dispose: () => {},
              layout: () => {}
            }),
            setTheme: (theme: string) => {}
          }
        };
        resolve();
      }, 100);
    });
  }

  private setupEditorEventHandlers(): void {
    if (!this.editor) return;

    // Handle content changes
    this.editor.onDidChangeModelContent(() => {
      const code = this.editor.getValue();
      this.syncStatus = 'syncing';
      this.codeChangeSubject.next(code);
    });

    // Handle cursor position changes
    this.editor.onDidChangeCursorPosition((e: any) => {
      this.cursorPosition = {
        line: e.position.lineNumber,
        column: e.position.column
      };
      this.cursorPositionChange.emit(this.cursorPosition);
    });

    // Handle selection changes
    this.editor.onDidChangeCursorSelection((e: any) => {
      const selection = e.selection;
      if (selection.isEmpty()) {
        this.selectionInfo = '';
      } else {
        const startLine = selection.startLineNumber;
        const endLine = selection.endLineNumber;
        const selectedLines = endLine - startLine + 1;
        this.selectionInfo = `${selectedLines} line(s) selected`;
      }
    });
  }

  private createFallbackEditor(): void {
    // Create a simple textarea fallback if Monaco Editor fails to load
    const textarea = document.createElement('textarea');
    textarea.value = this.initialCode;
    textarea.readOnly = this.config.readOnly;
    textarea.style.width = '100%';
    textarea.style.height = '100%';
    textarea.style.border = 'none';
    textarea.style.outline = 'none';
    textarea.style.resize = 'none';
    textarea.style.fontFamily = 'Monaco, Menlo, "Ubuntu Mono", monospace';
    textarea.style.fontSize = `${this.config.fontSize}px`;
    textarea.style.padding = '16px';

    textarea.addEventListener('input', (e) => {
      const target = e.target as HTMLTextAreaElement;
      this.syncStatus = 'syncing';
      this.codeChangeSubject.next(target.value);
    });

    this.editorContainer.nativeElement.appendChild(textarea);
  }

  onLanguageChange(language: string): void {
    this.config.language = language;
    if (this.editor) {
      monaco.editor.setModelLanguage(this.editor.getModel(), language);
    }
  }

  onThemeChange(theme: 'vs-dark' | 'vs-light'): void {
    this.config.theme = theme;
    if (this.editor) {
      monaco.editor.setTheme(theme);
    }
  }

  onFontSizeChange(fontSize: number): void {
    this.config.fontSize = fontSize;
    if (this.editor) {
      this.editor.updateOptions({ fontSize });
    }
  }

  onWordWrapChange(wordWrap: 'on' | 'off'): void {
    this.config.wordWrap = wordWrap;
    if (this.editor) {
      this.editor.updateOptions({ wordWrap });
    }
  }

  formatCode(): void {
    if (this.editor) {
      this.editor.getAction('editor.action.formatDocument').run();
    }
  }

  resetCode(): void {
    if (this.editor) {
      this.editor.setValue(this.initialCode);
    }
  }

  getSyncIcon(): string {
    switch (this.syncStatus) {
      case 'synced':
        return 'check_circle';
      case 'syncing':
        return 'sync';
      case 'error':
        return 'error';
      default:
        return 'sync';
    }
  }

  getCode(): string {
    return this.editor ? this.editor.getValue() : '';
  }

  setCode(code: string): void {
    if (this.editor) {
      this.editor.setValue(code);
    }
  }
}