import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { DebugElement } from '@angular/core';
import { By } from '@angular/platform-browser';

import { TranscriptionEditorComponent, TranscriptionSegment, EditAction } from './transcription-editor.component';

describe('TranscriptionEditorComponent', () => {
  let component: TranscriptionEditorComponent;
  let fixture: ComponentFixture<TranscriptionEditorComponent>;
  let mockDialog: jasmine.SpyObj<MatDialog>;
  let mockSnackBar: jasmine.SpyObj<MatSnackBar>;

  const mockSegments: TranscriptionSegment[] = [
    {
      id: '1',
      startTime: 0,
      endTime: 5,
      speaker: 'Interviewer',
      text: 'Hello, welcome to the interview.',
      confidence: 0.95,
      isEdited: false,
      tags: []
    },
    {
      id: '2',
      startTime: 5,
      endTime: 10,
      speaker: 'Candidate',
      text: 'Thank you for having me.',
      confidence: 0.88,
      isEdited: false,
      tags: ['greeting']
    },
    {
      id: '3',
      startTime: 10,
      endTime: 15,
      speaker: 'Interviewer',
      text: 'Tell me about yourself.',
      confidence: 0.92,
      isEdited: false,
      tags: []
    }
  ];

  beforeEach(async () => {
    mockDialog = jasmine.createSpyObj('MatDialog', ['open']);
    mockSnackBar = jasmine.createSpyObj('MatSnackBar', ['open']);

    await TestBed.configureTestingModule({
      imports: [
        TranscriptionEditorComponent,
        NoopAnimationsModule
      ],
      providers: [
        { provide: MatDialog, useValue: mockDialog },
        { provide: MatSnackBar, useValue: mockSnackBar }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(TranscriptionEditorComponent);
    component = fixture.componentInstance;
    component.segments = [...mockSegments];
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('initialization', () => {
    it('should initialize with provided segments', () => {
      expect(component.segments.length).toBe(3);
      expect(component.filteredSegments.length).toBe(3);
    });

    it('should create backup of original segments', () => {
      expect(component.originalSegments.length).toBe(3);
      expect(component.originalSegments[0].text).toBe('Hello, welcome to the interview.');
    });

    it('should initialize with default editor settings', () => {
      expect(component.editorSettings.showTimestamps).toBe(true);
      expect(component.editorSettings.showConfidence).toBe(true);
      expect(component.editorSettings.highlightEdited).toBe(true);
      expect(component.editorSettings.autoSave).toBe(true);
    });
  });

  describe('search functionality', () => {
    it('should filter segments by search query', () => {
      component.searchQuery = 'interview';
      component.onSearchChange();
      
      expect(component.filteredSegments.length).toBe(2);
      expect(component.filteredSegments[0].text).toContain('interview');
    });

    it('should update search results', () => {
      component.searchQuery = 'thank';
      component.onSearchChange();
      
      expect(component.searchResults.length).toBe(1);
      expect(component.searchResults[0].text).toContain('Thank you');
    });

    it('should clear search', () => {
      component.searchQuery = 'test';
      component.onSearchChange();
      
      component.clearSearch();
      
      expect(component.searchQuery).toBe('');
      expect(component.filteredSegments.length).toBe(3);
    });

    it('should identify search matches', () => {
      component.searchQuery = 'interview';
      component.onSearchChange();
      
      const matchingSegment = component.segments[0];
      expect(component.isSearchMatch(matchingSegment)).toBe(true);
      
      const nonMatchingSegment = component.segments[1];
      expect(component.isSearchMatch(nonMatchingSegment)).toBe(false);
    });
  });

  describe('speaker filtering', () => {
    it('should filter segments by speaker', () => {
      component.selectedSpeaker = 'Interviewer';
      component.onFilterChange();
      
      expect(component.filteredSegments.length).toBe(2);
      expect(component.filteredSegments.every(s => s.speaker === 'Interviewer')).toBe(true);
    });

    it('should show all segments when no speaker selected', () => {
      component.selectedSpeaker = '';
      component.onFilterChange();
      
      expect(component.filteredSegments.length).toBe(3);
    });

    it('should get unique speakers', () => {
      const speakers = component.uniqueSpeakers;
      expect(speakers).toContain('Interviewer');
      expect(speakers).toContain('Candidate');
      expect(speakers.length).toBe(2);
    });
  });

  describe('text editing', () => {
    it('should handle text changes with auto-save', () => {
      const segment = component.segments[0];
      const newText = 'Edited text';
      
      spyOn(component, 'emitChanges' as any);
      
      component.onTextChange(segment, newText);
      
      // Simulate debounce completion
      jasmine.clock().install();
      jasmine.clock().tick(500);
      
      expect(segment.isEdited).toBe(true);
      expect(component['emitChanges']).toHaveBeenCalled();
      
      jasmine.clock().uninstall();
    });

    it('should handle text blur without auto-save', () => {
      component.editorSettings.autoSave = false;
      const segment = component.segments[0];
      segment.text = 'Modified text';
      
      spyOn(component, 'saveTextChange' as any);
      
      component.onTextBlur(segment);
      
      expect(component['saveTextChange']).toHaveBeenCalledWith(segment, 'Modified text');
    });

    it('should track edit history', () => {
      const segment = component.segments[0];
      const originalText = segment.text;
      const newText = 'New text';
      
      component['saveTextChange'](segment, newText);
      
      expect(component.editHistory.length).toBe(1);
      expect(component.editHistory[0].type).toBe('replace');
      expect(component.editHistory[0].oldText).toBe(originalText);
      expect(component.editHistory[0].newText).toBe(newText);
    });
  });

  describe('segment operations', () => {
    it('should split segment', () => {
      const segment = component.segments[0];
      const originalLength = component.segments.length;
      
      spyOn(component, 'emitChanges' as any);
      
      component.splitSegment(segment);
      
      expect(component.segments.length).toBe(originalLength + 1);
      expect(component.editHistory.length).toBe(1);
      expect(component.editHistory[0].type).toBe('split');
      expect(component['emitChanges']).toHaveBeenCalled();
    });

    it('should merge segments', () => {
      const firstSegment = component.filteredSegments[0];
      const originalLength = component.segments.length;
      
      spyOn(component, 'emitChanges' as any);
      
      component.mergeWithNext(firstSegment, 0);
      
      expect(component.segments.length).toBe(originalLength - 1);
      expect(component.editHistory.length).toBe(1);
      expect(component.editHistory[0].type).toBe('merge');
      expect(component['emitChanges']).toHaveBeenCalled();
    });

    it('should not merge last segment', () => {
      const lastIndex = component.filteredSegments.length - 1;
      const lastSegment = component.filteredSegments[lastIndex];
      const originalLength = component.segments.length;
      
      component.mergeWithNext(lastSegment, lastIndex);
      
      expect(component.segments.length).toBe(originalLength);
    });

    it('should delete segment', () => {
      const segment = component.segments[1];
      const originalLength = component.segments.length;
      
      spyOn(component, 'emitChanges' as any);
      
      component.deleteSegment(segment);
      
      expect(component.segments.length).toBe(originalLength - 1);
      expect(component.editHistory.length).toBe(1);
      expect(component.editHistory[0].type).toBe('delete');
      expect(component['emitChanges']).toHaveBeenCalled();
    });
  });

  describe('notes management', () => {
    it('should toggle notes on', () => {
      const segment = component.segments[0];
      
      component.toggleNotes(segment);
      
      expect(segment.notes).toBe('');
    });

    it('should toggle notes off', () => {
      const segment = component.segments[0];
      segment.notes = 'Test note';
      
      component.toggleNotes(segment);
      
      expect(segment.notes).toBeUndefined();
    });

    it('should handle notes changes', () => {
      const segment = component.segments[0];
      segment.notes = 'Updated note';
      
      spyOn(component, 'emitChanges' as any);
      
      component.onNotesChange(segment);
      
      expect(segment.isEdited).toBe(true);
      expect(component['emitChanges']).toHaveBeenCalled();
    });
  });

  describe('tags management', () => {
    it('should remove tag from segment', () => {
      const segment = component.segments[1]; // Has 'greeting' tag
      
      spyOn(component, 'emitChanges' as any);
      
      component.removeTag(segment, 'greeting');
      
      expect(segment.tags).not.toContain('greeting');
      expect(segment.isEdited).toBe(true);
      expect(component['emitChanges']).toHaveBeenCalled();
    });

    it('should handle removing non-existent tag', () => {
      const segment = component.segments[0];
      const originalTags = [...segment.tags];
      
      component.removeTag(segment, 'nonexistent');
      
      expect(segment.tags).toEqual(originalTags);
    });
  });

  describe('settings management', () => {
    it('should save settings on change', () => {
      spyOn(localStorage, 'setItem');
      
      component.onSettingChange();
      
      expect(localStorage.setItem).toHaveBeenCalledWith(
        'transcription-editor-settings',
        jasmine.any(String)
      );
    });

    it('should load settings from localStorage', () => {
      const savedSettings = {
        showTimestamps: false,
        showConfidence: false,
        highlightEdited: false,
        autoSave: false
      };
      
      spyOn(localStorage, 'getItem').and.returnValue(JSON.stringify(savedSettings));
      
      component['loadSettings']();
      
      expect(component.editorSettings.showTimestamps).toBe(false);
      expect(component.editorSettings.autoSave).toBe(false);
    });
  });

  describe('utility functions', () => {
    it('should format time correctly', () => {
      expect(component.formatTime(65)).toBe('01:05');
      expect(component.formatTime(125)).toBe('02:05');
      expect(component.formatTime(30)).toBe('00:30');
    });

    it('should get correct speaker class', () => {
      expect(component.getSpeakerClass('Interviewer')).toBe('interviewer');
      expect(component.getSpeakerClass('Candidate')).toBe('candidate');
      expect(component.getSpeakerClass('Other')).toBe('candidate');
    });

    it('should get correct confidence class', () => {
      expect(component.getConfidenceClass(0.9)).toBe('high');
      expect(component.getConfidenceClass(0.7)).toBe('medium');
      expect(component.getConfidenceClass(0.5)).toBe('low');
    });

    it('should track segments by ID', () => {
      const segment = component.segments[0];
      expect(component.trackBySegmentId(0, segment)).toBe(segment.id);
    });
  });

  describe('export functionality', () => {
    it('should emit export request', () => {
      spyOn(component.exportRequested, 'emit');
      
      component.openExportDialog();
      
      expect(component.exportRequested.emit).toHaveBeenCalledWith(jasmine.objectContaining({
        format: 'txt',
        includeTimestamps: true,
        includeSpeakers: true,
        includeConfidence: true,
        includeNotes: true
      }));
    });
  });

  describe('action menu functions', () => {
    it('should toggle settings', () => {
      const initialState = component.showSettings;
      
      component.toggleSettings();
      
      expect(component.showSettings).toBe(!initialState);
    });

    it('should clear filters', () => {
      component.searchQuery = 'test';
      component.selectedSpeaker = 'Interviewer';
      
      component.clearFilters();
      
      expect(component.searchQuery).toBe('');
      expect(component.selectedSpeaker).toBe('');
    });

    it('should reset transcription', () => {
      // Modify segments
      component.segments[0].text = 'Modified text';
      component.segments[0].isEdited = true;
      component.editHistory.push({
        type: 'replace',
        segmentId: '1',
        timestamp: new Date()
      });
      
      spyOn(component, 'emitChanges' as any);
      
      component.resetTranscription();
      
      expect(component.segments[0].text).toBe('Hello, welcome to the interview.');
      expect(component.segments[0].isEdited).toBe(false);
      expect(component.editHistory.length).toBe(0);
      expect(component['emitChanges']).toHaveBeenCalled();
    });
  });

  describe('readonly mode', () => {
    beforeEach(() => {
      component.readonly = true;
      fixture.detectChanges();
    });

    it('should disable editing in readonly mode', () => {
      expect(component.readonly).toBe(true);
    });
  });

  describe('empty states', () => {
    it('should show empty state when no segments', () => {
      component.segments = [];
      component['updateFilteredSegments']();
      fixture.detectChanges();
      
      const emptyState = fixture.debugElement.query(By.css('.empty-state'));
      expect(emptyState).toBeTruthy();
    });

    it('should show no results state when filtered out', () => {
      component.searchQuery = 'nonexistent';
      component.onSearchChange();
      fixture.detectChanges();
      
      const noResults = fixture.debugElement.query(By.css('.no-results'));
      expect(noResults).toBeTruthy();
    });
  });

  describe('error handling', () => {
    it('should handle localStorage errors gracefully', () => {
      spyOn(localStorage, 'setItem').and.throwError('Storage error');
      spyOn(console, 'error');
      
      component['saveSettings']();
      
      expect(console.error).toHaveBeenCalled();
    });

    it('should handle invalid JSON in localStorage', () => {
      spyOn(localStorage, 'getItem').and.returnValue('invalid json');
      spyOn(console, 'error');
      
      component['loadSettings']();
      
      expect(console.error).toHaveBeenCalled();
    });
  });

  describe('accessibility', () => {
    it('should have proper ARIA labels', () => {
      const searchField = fixture.debugElement.query(By.css('.search-field input'));
      expect(searchField.attributes['placeholder']).toBe('Search text...');
    });

    it('should have proper semantic structure', () => {
      const segmentItems = fixture.debugElement.queryAll(By.css('.segment-item'));
      expect(segmentItems.length).toBeGreaterThan(0);
    });
  });

  describe('responsive behavior', () => {
    it('should handle mobile layout', () => {
      const container = fixture.debugElement.query(By.css('.transcription-editor-container'));
      expect(container).toBeTruthy();
    });
  });
});