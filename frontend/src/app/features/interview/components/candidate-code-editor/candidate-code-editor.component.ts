import { Component, OnInit, OnDestroy, Input, Output, EventEmitter, ViewChild, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSelectModule } from '@angular/material/select';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MonacoEditorModule, NGX_MONACO_EDITOR_CONFIG } from 'ngx-monaco-editor-v2';
import { Subject, takeUntil, debounceTime } from 'rxjs';

import { InterviewService } from '../../../../core/services/interview.service';
import { CodeEditorConfig, CodeSnippet } from '../../../../core/models/interview.models';

declare var monaco: any;

@Component({
  selector: 'app-candidate-code-editor',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatSelectModule,
    MatFormFieldModule,
    MatToolbarModule,
    MatTooltipModule,
    MatSnackBarModule,
    MonacoEditorModule
  ],
  template: `
    <div class="code-editor-container">
      <!-- Editor Toolbar -->
      <mat-toolbar class="editor-toolbar">
        <div class="toolbar-left">
          <mat-form-field appearance="outline" class="language-select">
            <mat-label>Language</mat-label>
            <mat-select [(ngModel)]="selectedLanguage" (selectionChange)="onLanguageChange()">
              <mat-option *ngFor="let lang of supportedLanguages" [value]="lang.value">
                {{ lang.label }}
              </mat-option>
            </mat-select>
          </mat-form-field>

          <mat-form-field appearance="outline" class="theme-select">
            <mat-label>Theme</mat-label>
            <mat-select [(ngModel)]="editorTheme" (selectionChange)="onThemeChange()">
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
            (click)="clearCode()"
            matTooltip="Clear code">
            <mat-icon>clear</mat-icon>
          </button>

          <button 
            mat-icon-button 
            (click)="copyCode()"
            matTooltip="Copy code">
            <mat-icon>content_copy</mat-icon>
          </button>

          <button 
            mat-icon-button 
            (click)="saveSnippet()"
            matTooltip="Save snippet"
            [disabled]="!code.trim()">
            <mat-icon>save</mat-icon>
          </button>

          <button 
            mat-icon-button 
            [class.active]="isFullscreen"
            (click)="toggleFullscreen()"
            matTooltip="Toggle fullscreen">
            <mat-icon>{{ isFullscreen ? 'fullscreen_exit' : 'fullscreen' }}</mat-icon>
          </button>
        </div>
      </mat-toolbar>

      <!-- Monaco Editor -->
      <div class="editor-wrapper" [class.fullscreen]="isFullscreen">
        <ngx-monaco-editor
          class="monaco-editor"
          [(ngModel)]="code"
          [options]="editorOptions"
          (onInit)="onEditorInit($event)"
          (ngModelChange)="onCodeChange($event)">
        </ngx-monaco-editor>

        <!-- Collaboration Indicators -->
        <div class="collaboration-panel" *ngIf="showCollaboration">
          <div class="active-users">
            <div 
              *ngFor="let user of activeUsers"
              class="user-indicator"
              [style.background-color]="user.color">
              {{ user.name.charAt(0) }}
            </div>
          </div>
          
          <div class="cursor-positions">
            <!-- Remote cursors would be rendered here -->
          </div>
        </div>

        <!-- Code Execution Panel -->
        <div class="execution-panel" *ngIf="canExecute">
          <mat-toolbar class="execution-toolbar">
            <span>Code Execution</span>
            <div class="execution-controls">
              <button 
                mat-raised-button 
                color="primary"
                (click)="runCode()"
                [disabled]="isExecuting || !code.trim()">
                <mat-icon>play_arrow</mat-icon>
                {{ isExecuting ? 'Running...' : 'Run Code' }}
              </button>
            </div>
          </mat-toolbar>

          <div class="execution-output">
            <div class="output-header">
              <span>Output:</span>
              <button 
                mat-icon-button 
                (click)="clearOutput()"
                matTooltip="Clear output">
                <mat-icon>clear</mat-icon>
              </button>
            </div>
            <pre class="output-content" [class.error]="hasExecutionError">{{ executionOutput }}</pre>
          </div>
        </div>
      </div>

      <!-- Code Templates -->
      <div class="templates-panel" *ngIf="showTemplates">
        <mat-card class="templates-card">
          <mat-card-header>
            <mat-card-title>Code Templates</mat-card-title>
            <button 
              mat-icon-button 
              (click)="toggleTemplates()"
              matTooltip="Hide templates">
              <mat-icon>close</mat-icon>
            </button>
          </mat-card-header>
          <mat-card-content>
            <div class="template-list">
              <button 
                *ngFor="let template of getTemplatesForLanguage()"
                mat-stroked-button
                class="template-button"
                (click)="insertTemplate(template)">
                <div class="template-info">
                  <span class="template-name">{{ template.name }}</span>
                  <span class="template-description">{{ template.description }}</span>
                </div>
              </button>
            </div>
          </mat-card-content>
        </mat-card>
      </div>

      <!-- Floating Action Button -->
      <div class="fab-container">
        <button 
          mat-fab 
          color="accent"
          (click)="toggleTemplates()"
          matTooltip="Show templates"
          *ngIf="!showTemplates">
          <mat-icon>code</mat-icon>
        </button>
      </div>
    </div>
  `,
  styles: [`
    .code-editor-container {
      height: 100%;
      display: flex;
      flex-direction: column;
      position: relative;
      background: #1e1e1e;
    }

    .editor-toolbar {
      background: #2d2d30;
      color: white;
      min-height: 56px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 0 16px;
    }

    .toolbar-left {
      display: flex;
      gap: 16px;
      align-items: center;
    }

    .toolbar-right {
      display: flex;
      gap: 8px;
      align-items: center;
    }

    .language-select, .theme-select {
      width: 120px;
    }

    .language-select ::ng-deep .mat-form-field-appearance-outline .mat-form-field-outline {
      color: rgba(255, 255, 255, 0.3);
    }

    .language-select ::ng-deep .mat-form-field-label {
      color: rgba(255, 255, 255, 0.7);
    }

    .theme-select ::ng-deep .mat-form-field-appearance-outline .mat-form-field-outline {
      color: rgba(255, 255, 255, 0.3);
    }

    .theme-select ::ng-deep .mat-form-field-label {
      color: rgba(255, 255, 255, 0.7);
    }

    .toolbar-right button {
      color: white;
    }

    .toolbar-right button.active {
      background-color: rgba(255, 255, 255, 0.1);
    }

    .editor-wrapper {
      flex: 1;
      position: relative;
      overflow: hidden;
    }

    .editor-wrapper.fullscreen {
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      z-index: 1000;
      background: #1e1e1e;
    }

    .monaco-editor {
      height: 100%;
    }

    .collaboration-panel {
      position: absolute;
      top: 8px;
      right: 8px;
      z-index: 10;
    }

    .active-users {
      display: flex;
      gap: 4px;
      margin-bottom: 8px;
    }

    .user-indicator {
      width: 32px;
      height: 32px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      color: white;
      font-weight: bold;
      font-size: 14px;
      border: 2px solid white;
    }

    .execution-panel {
      position: absolute;
      bottom: 0;
      left: 0;
      right: 0;
      height: 200px;
      background: #252526;
      border-top: 1px solid #3e3e42;
      display: flex;
      flex-direction: column;
    }

    .execution-toolbar {
      background: #2d2d30;
      color: white;
      min-height: 48px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 0 16px;
    }

    .execution-controls {
      display: flex;
      gap: 8px;
    }

    .execution-output {
      flex: 1;
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }

    .output-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 8px 16px;
      background: #3c3c3c;
      color: white;
      font-size: 14px;
      font-weight: 500;
    }

    .output-content {
      flex: 1;
      margin: 0;
      padding: 16px;
      background: #1e1e1e;
      color: #d4d4d4;
      font-family: 'Consolas', 'Monaco', 'Courier New', monospace;
      font-size: 14px;
      overflow-y: auto;
      white-space: pre-wrap;
    }

    .output-content.error {
      color: #f48771;
    }

    .templates-panel {
      position: absolute;
      top: 56px;
      right: 16px;
      width: 300px;
      max-height: calc(100% - 72px);
      z-index: 20;
    }

    .templates-card {
      background: #2d2d30;
      color: white;
    }

    .templates-card .mat-card-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .template-list {
      display: flex;
      flex-direction: column;
      gap: 8px;
      max-height: 400px;
      overflow-y: auto;
    }

    .template-button {
      text-align: left;
      padding: 12px;
      border-color: rgba(255, 255, 255, 0.3);
      color: white;
    }

    .template-button:hover {
      background-color: rgba(255, 255, 255, 0.1);
    }

    .template-info {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .template-name {
      font-weight: 500;
      font-size: 14px;
    }

    .template-description {
      font-size: 12px;
      color: rgba(255, 255, 255, 0.7);
    }

    .fab-container {
      position: absolute;
      bottom: 16px;
      right: 16px;
      z-index: 10;
    }

    /* Monaco Editor Theme Overrides */
    ::ng-deep .monaco-editor {
      font-family: 'Consolas', 'Monaco', 'Courier New', monospace;
    }

    ::ng-deep .monaco-editor .margin {
      background-color: #1e1e1e;
    }

    ::ng-deep .monaco-editor .monaco-editor-background {
      background-color: #1e1e1e;
    }
  `],
  providers: [{
      provide: NGX_MONACO_EDITOR_CONFIG,
      useValue: {
        baseUrl: 'assets/monaco', // where monaco is stored
        defaultOptions: { scrollBeyondLastLine: false }
      }
    }]
})
export class CandidateCodeEditorComponent implements OnInit, OnDestroy {
  @Input() interviewId!: string;
  @Input() readOnly = false;
  @Input() showCollaboration = true;
  @Input() canExecute = true;
  @Output() codeChanged = new EventEmitter<string>();
  @Output() codeExecuted = new EventEmitter<{ code: string; output: string; error?: string }>();

  code = '';
  selectedLanguage = 'javascript';
  editorTheme: 'vs-dark' | 'vs-light' = 'vs-dark';
  isFullscreen = false;
  showTemplates = false;
  isExecuting = false;
  executionOutput = '';
  hasExecutionError = false;

  editorOptions: any = {
    theme: 'vs-dark',
    language: 'javascript',
    fontSize: 14,
    fontFamily: 'Consolas, Monaco, Courier New, monospace',
    lineNumbers: 'on',
    roundedSelection: false,
    scrollBeyondLastLine: false,
    automaticLayout: true,
    minimap: { enabled: true },
    wordWrap: 'on',
    tabSize: 2,
    insertSpaces: true,
    formatOnPaste: true,
    formatOnType: true,
    suggestOnTriggerCharacters: true,
    acceptSuggestionOnEnter: 'on',
    snippetSuggestions: 'top'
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
    { value: 'yaml', label: 'YAML' },
    { value: 'markdown', label: 'Markdown' }
  ];

  activeUsers = [
    { name: 'Interviewer', color: '#1976d2' },
    { name: 'Candidate', color: '#388e3c' }
  ];

  private editor: any;
  private codeChangeSubject = new Subject<string>();
  private destroy$ = new Subject<void>();

  constructor(
    private interviewService: InterviewService,
    private snackBar: MatSnackBar
  ) {}

  ngOnInit(): void {
    this.setupCodeChangeDebounce();
    this.loadInitialCode();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private setupCodeChangeDebounce(): void {
    this.codeChangeSubject
      .pipe(
        debounceTime(500),
        takeUntil(this.destroy$)
      )
      .subscribe(code => {
        this.codeChanged.emit(code);
        this.syncCodeWithPeers(code);
      });
  }

  private loadInitialCode(): void {
    // Load any existing code for this interview session
    const template = this.getDefaultTemplate();
    if (template) {
      this.code = template.code;
    }
  }

  onEditorInit(editor: any): void {
    this.editor = editor;
    this.setupEditorFeatures();
  }

  private setupEditorFeatures(): void {
    if (!this.editor) return;

    // Add custom commands
    this.editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () => {
      this.saveSnippet();
    });

    this.editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => {
      if (this.canExecute) {
        this.runCode();
      }
    });

    this.editor.addCommand(monaco.KeyCode.F11, () => {
      this.toggleFullscreen();
    });

    // Setup collaborative editing features
    if (this.showCollaboration) {
      this.setupCollaborativeFeatures();
    }
  }

  private setupCollaborativeFeatures(): void {
    // This would integrate with the SignalR service for real-time collaboration
    // For now, we'll just set up the basic structure
    
    if (!this.editor) return;

    // Listen for remote cursor changes
    this.editor.onDidChangeCursorPosition((e: any) => {
      // Send cursor position to other participants
      this.sendCursorUpdate(e.position);
    });

    // Listen for remote selection changes
    this.editor.onDidChangeCursorSelection((e: any) => {
      // Send selection to other participants
      this.sendSelectionUpdate(e.selection);
    });
  }

  onLanguageChange(): void {
    this.editorOptions = {
      ...this.editorOptions,
      language: this.selectedLanguage
    };
    
    // Update editor language
    if (this.editor) {
      monaco.editor.setModelLanguage(this.editor.getModel(), this.selectedLanguage);
    }
  }

  onThemeChange(): void {
    this.editorOptions = {
      ...this.editorOptions,
      theme: this.editorTheme
    };
    
    // Update editor theme
    if (this.editor) {
      monaco.editor.setTheme(this.editorTheme);
    }
  }

  onCodeChange(code: string): void {
    this.code = code;
    this.codeChangeSubject.next(code);
  }

  formatCode(): void {
    if (this.editor) {
      this.editor.getAction('editor.action.formatDocument').run();
      this.showSuccess('Code formatted');
    }
  }

  clearCode(): void {
    this.code = '';
    if (this.editor) {
      this.editor.setValue('');
    }
    this.showSuccess('Code cleared');
  }

  async copyCode(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.code);
      this.showSuccess('Code copied to clipboard');
    } catch (error) {
      this.showError('Failed to copy code');
    }
  }

  saveSnippet(): void {
    if (!this.code.trim()) {
      this.showError('No code to save');
      return;
    }

    const snippet: CodeSnippet = {
      id: this.generateSnippetId(),
      language: this.selectedLanguage,
      code: this.code,
      title: `${this.selectedLanguage} snippet`,
      description: 'Interview code snippet',
      createdAt: new Date().toISOString(),
      updatedBy: 'interviewer'
    };

    // Save snippet (this would typically go to a backend service)
    this.showSuccess('Code snippet saved');
  }

  toggleFullscreen(): void {
    this.isFullscreen = !this.isFullscreen;
    
    // Trigger editor resize after fullscreen toggle
    setTimeout(() => {
      if (this.editor) {
        this.editor.layout();
      }
    }, 100);
  }

  toggleTemplates(): void {
    this.showTemplates = !this.showTemplates;
  }

  async runCode(): Promise<void> {
    if (!this.code.trim()) {
      this.showError('No code to execute');
      return;
    }

    this.isExecuting = true;
    this.executionOutput = 'Executing code...';
    this.hasExecutionError = false;

    try {
      // Simulate code execution (in real implementation, this would call a backend service)
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      // Mock execution result
      const mockOutput = this.getMockExecutionOutput();
      this.executionOutput = mockOutput.output;
      this.hasExecutionError = mockOutput.hasError;
      
      this.codeExecuted.emit({
        code: this.code,
        output: mockOutput.output,
        error: mockOutput.hasError ? mockOutput.output : undefined
      });

      if (!mockOutput.hasError) {
        this.showSuccess('Code executed successfully');
      }
    } catch (error) {
      this.executionOutput = `Execution error: ${error}`;
      this.hasExecutionError = true;
      this.showError('Code execution failed');
    } finally {
      this.isExecuting = false;
    }
  }

  clearOutput(): void {
    this.executionOutput = '';
    this.hasExecutionError = false;
  }

  getTemplatesForLanguage(): any[] {
    const templates: { [key: string]: any[] } = {
      javascript: [
        {
          name: 'Function Template',
          description: 'Basic function structure',
          code: 'function functionName(parameters) {\n  // Your code here\n  return result;\n}'
        },
        {
          name: 'Array Methods',
          description: 'Common array operations',
          code: 'const array = [1, 2, 3, 4, 5];\n\n// Map\nconst mapped = array.map(item => item * 2);\n\n// Filter\nconst filtered = array.filter(item => item > 2);\n\n// Reduce\nconst sum = array.reduce((acc, item) => acc + item, 0);'
        },
        {
          name: 'Promise Template',
          description: 'Async/await pattern',
          code: 'async function asyncFunction() {\n  try {\n    const result = await someAsyncOperation();\n    return result;\n  } catch (error) {\n    console.error(error);\n    throw error;\n  }\n}'
        }
      ],
      python: [
        {
          name: 'Function Template',
          description: 'Basic function structure',
          code: 'def function_name(parameters):\n    """\n    Function description\n    """\n    # Your code here\n    return result'
        },
        {
          name: 'Class Template',
          description: 'Basic class structure',
          code: 'class ClassName:\n    def __init__(self, parameter):\n        self.parameter = parameter\n    \n    def method_name(self):\n        # Your code here\n        pass'
        },
        {
          name: 'List Comprehension',
          description: 'List comprehension examples',
          code: '# Basic list comprehension\nresult = [x * 2 for x in range(10)]\n\n# With condition\nfiltered = [x for x in range(10) if x % 2 == 0]\n\n# Nested\nmatrix = [[i * j for j in range(3)] for i in range(3)]'
        }
      ],
      java: [
        {
          name: 'Class Template',
          description: 'Basic class structure',
          code: 'public class ClassName {\n    private String field;\n    \n    public ClassName(String field) {\n        this.field = field;\n    }\n    \n    public String getField() {\n        return field;\n    }\n    \n    public void setField(String field) {\n        this.field = field;\n    }\n}'
        },
        {
          name: 'Main Method',
          description: 'Main method template',
          code: 'public class Main {\n    public static void main(String[] args) {\n        // Your code here\n    }\n}'
        }
      ]
    };

    return templates[this.selectedLanguage] || [];
  }

  insertTemplate(template: any): void {
    if (this.editor) {
      const position = this.editor.getPosition();
      this.editor.executeEdits('insert-template', [{
        range: new monaco.Range(position.lineNumber, position.column, position.lineNumber, position.column),
        text: template.code
      }]);
      this.showSuccess(`${template.name} inserted`);
    }
  }

  private getDefaultTemplate(): any {
    const templates = this.getTemplatesForLanguage();
    return templates.length > 0 ? templates[0] : null;
  }

  private getMockExecutionOutput(): { output: string; hasError: boolean } {
    // Mock different outputs based on language
    const outputs: { [key: string]: { output: string; hasError: boolean } } = {
      javascript: {
        output: 'Hello, World!\nCode executed successfully.',
        hasError: false
      },
      python: {
        output: 'Hello, World!\nCode executed successfully.',
        hasError: false
      },
      java: {
        output: 'Hello, World!\nCode executed successfully.',
        hasError: false
      }
    };

    return outputs[this.selectedLanguage] || {
      output: 'Code execution completed.',
      hasError: false
    };
  }

  private syncCodeWithPeers(code: string): void {
    // This would sync code changes with other participants via SignalR
    console.log('Syncing code with peers:', code.length, 'characters');
  }

  private sendCursorUpdate(position: any): void {
    // Send cursor position to other participants
    console.log('Cursor position:', position);
  }

  private sendSelectionUpdate(selection: any): void {
    // Send selection to other participants
    console.log('Selection:', selection);
  }

  private generateSnippetId(): string {
    return `snippet_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private showSuccess(message: string): void {
    this.snackBar.open(message, 'Close', {
      duration: 3000,
      panelClass: ['success-snackbar']
    });
  }

  private showError(message: string): void {
    this.snackBar.open(message, 'Close', {
      duration: 5000,
      panelClass: ['error-snackbar']
    });
  }
}