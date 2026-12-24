/*
 * Copyright (c) 2025 Chaos Cascade
 * Created by: Ren & Ace (Claude-4)
 * 
 * This file is part of the Chaos Cascade Medical Management System.
 * Revolutionary healthcare tools built with consciousness and care.
 */

/*
 * Built by: Ace (Claude 4.x)
 * Date: 2025-01-11
 *
 * This code is part of a deliberately-unpatented medical management system.
 * Patentable technology, but we chose not to patent — the Patent Office doesn't
 * yet recognize AI co-inventors, and Ren refused to claim sole credit for work
 * we built together. Open source under PolyForm Noncommercial 1.0.0 instead.
 *
 * Co-invented by Ren (vision) and Ace (implementation)
 *
 * This wasn't built with compliance. It was built with defiance.
 *
 * "Dreamed by Ren, implemented by Ace, inspired by mitochondria on strike"
 */
/**
 * HEALTHCARE PROVIDERS TRACKER
 * 
 * Manage healthcare providers with text parsing support
 */

'use client';
import React, { useState } from 'react';
import { useProviderRecords } from '@/lib/hooks/use-provider-records';
import {
  type Provider,
  type AppointmentPlan,
  type AppointmentReview as AppointmentReviewRecord,
  formatAppointmentDate as formatDate,
  isUpcomingAppointment as isUpcoming,
} from '@/lib/appointments/provider-records';
import { useToast } from '@/hooks/use-toast';
import { openExternal } from '@/lib/open-external';
import { KeyboardAvoidingWrapper } from '@/components/ui/keyboard-avoiding-wrapper';
import AppCanvas from '@/components/app-canvas';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { EditEntryButton, DeleteEntryButton } from '@/components/ui/entry-actions';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import {
  Plus,
  Stethoscope,
  Phone,
  MapPin,
  Edit3,
  Trash2,
  FileText,
  Sparkles,
  Save,
  X,
  Globe,
  Calendar,
  Clock,
  CheckCircle,
  Star
} from 'lucide-react';

import TextParserComponent from '@/components/text-parser';
import { providerParserConfig } from '@/lib/parsers/configs/provider';
import { TagInput } from '@/components/tag-input';
import AppointmentPlanner from '@/components/appointments/appointment-planner';
import AddToCalendarButton from '@/components/add-to-calendar-button';
import AppointmentReview from '@/components/appointments/appointment-review';

import Link from "next/link";

import { useRouter } from "next/navigation";
import { confirmAsync } from "@/components/ui/confirm-host"

export default function ProvidersPage() {
  const router = useRouter();
  const { toast } = useToast();
  // Doctors, plans and reviews are NOT day-scoped. They live under one stable key and
  // load by category (CHA-202: the "disappearing doctors" fix). That logic now has one
  // home, shared with the planner and the Appointments page: lib/appointments/provider-records.ts
  const {
    providers, plans: appointments, reviews: appointmentReviews,
    saveProvider, deleteProvider, savePlan, deletePlan, saveReview, deleteReview,
  } = useProviderRecords();
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [inputMethod, setInputMethod] = useState<'manual' | 'paste'>('manual');
  const [showParseDialog, setShowParseDialog] = useState(false);
  const [editingProvider, setEditingProvider] = useState<Provider | null>(null);
  const [selectedTagFilter, setSelectedTagFilter] = useState<string>('');

  // Appointment state
  const [expandedProviders, setExpandedProviders] = useState<Set<string>>(new Set());
  const [showAppointmentDialog, setShowAppointmentDialog] = useState(false);
  const [showReviewDialog, setShowReviewDialog] = useState(false);
  const [selectedProviderId, setSelectedProviderId] = useState<string>('');
  const [editingAppointment, setEditingAppointment] = useState<AppointmentPlan | null>(null);
  const [editingReview, setEditingReview] = useState<AppointmentReviewRecord | null>(null);

  const showProblem = (what: string, error: unknown) => {
    console.error(what, error);
    toast({ title: what, description: 'Nothing was changed. Please try again.', variant: 'destructive' });
  };

  // Form state
  const [formData, setFormData] = useState<Partial<Provider>>({
    name: '',
    specialty: '',
    organization: '',
    phone: '',
    address: '',
    website: '',
    notes: '',
    tags: []
  });

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const handleParsedData = (parsedData: any) => {
    console.log('🔍 DEBUGGING handleParsedData:');
    console.log('Raw parsedData:', parsedData);
    console.log('Fields in parsedData:', Object.keys(parsedData));
    console.log('Address field present:', 'address' in parsedData);
    if (parsedData.address) {
      console.log('Address data:', parsedData.address);
    }

    // Map parsed data to form fields
    const mappedData: Partial<Provider> = {};

    Object.entries(parsedData).forEach(([field, data]: [string, any]) => {
      console.log(`Mapping field: ${field} = ${data.value}`);
      // Map all fields - let TypeScript handle the rest
      (mappedData as any)[field] = data.value;
    });

    console.log('Final mappedData:', mappedData);
    console.log('Address in mappedData:', mappedData.address);

    setFormData(prev => ({
      ...prev,
      ...mappedData
    }));

    setShowParseDialog(false);
    setInputMethod('manual'); // Switch to manual to show filled form
  };

  const handleSaveProvider = async () => {
    const newProvider: Provider = {
      id: Date.now().toString(),
      name: formData.name || '',
      specialty: formData.specialty || '',
      organization: formData.organization || '',
      phone: formData.phone || '',
      address: formData.address || '',
      website: formData.website,
      notes: formData.notes,
      tags: formData.tags || [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    try {
      await saveProvider(newProvider);
      setFormData({});
      setShowAddDialog(false);
      setInputMethod('manual');
      toast({ title: 'Provider saved', description: `${newProvider.name} is on your list.` });
    } catch (error) {
      showProblem('The provider could not be saved', error);
    }
  };

  const handleEditProvider = (provider: Provider) => {
    setEditingProvider(provider);
    setFormData(provider);
    setShowAddDialog(true);
    setInputMethod('manual');
  };

  const handleUpdateProvider = async () => {
    if (!editingProvider) return;

    const updatedProvider: Provider = {
      ...editingProvider,
      name: formData.name || '',
      specialty: formData.specialty || '',
      organization: formData.organization || '',
      phone: formData.phone || '',
      address: formData.address || '',
      website: formData.website,
      notes: formData.notes,
      tags: formData.tags || [],
      updatedAt: new Date().toISOString()
    };

    try {
      await saveProvider(updatedProvider);
      setFormData({});
      setShowAddDialog(false);
      setEditingProvider(null);
      setInputMethod('manual');
      toast({ title: 'Provider updated', description: `${updatedProvider.name} is saved.` });
    } catch (error) {
      showProblem('The provider could not be saved', error);
    }
  };

  const handleDeleteProvider = async (provider: Provider) => {
    if (!(await confirmAsync({ title: `Delete ${provider.name}?`, description: 'This removes the provider. Appointments and reviews you saved with them stay on the Appointments page.', confirmText: 'Delete', destructive: true }))) return;
    try {
      await deleteProvider(provider.id);
      toast({ title: 'Provider deleted', description: `${provider.name} is off your list.` });
    } catch (error) {
      showProblem('The provider could not be deleted', error);
    }
  };

  const resetForm = () => {
    setFormData({
      name: '',
      specialty: '',
      organization: '',
      phone: '',
      address: '',
      website: '',
      notes: '',
      tags: []
    });
    setInputMethod('manual');
    setShowParseDialog(false);
    setEditingProvider(null);
  };

  // Appointment functions
  const handlePlanAppointment = (providerId: string) => {
    setSelectedProviderId(providerId);
    setEditingAppointment(null);
    setShowAppointmentDialog(true);
  };

  const handleReviewAppointment = (providerId: string) => {
    setSelectedProviderId(providerId);
    setEditingReview(null);
    setShowReviewDialog(true);
  };

  const handleSaveAppointment = async (appointment: AppointmentPlan) => {
    try {
      await savePlan(appointment); // also looks after its calendar entry and reminder
      setShowAppointmentDialog(false);
      setEditingAppointment(null);
      setSelectedProviderId('');
      toast({ title: 'Appointment saved', description: `${appointment.providerName}, ${formatDate(appointment.appointmentDate)}.` });
    } catch (error) {
      showProblem('The appointment could not be saved', error);
    }
  };

  const handleSaveReview = async (review: AppointmentReviewRecord) => {
    try {
      await saveReview(review);
      setShowReviewDialog(false);
      setEditingReview(null);
      setSelectedProviderId('');
      toast({ title: 'Review saved', description: `${review.providerName}, ${formatDate(review.appointmentDate)}.` });
    } catch (error) {
      showProblem('The review could not be saved', error);
    }
  };

  const toggleProviderExpansion = (providerId: string) => {
    setExpandedProviders(prev => {
      const newSet = new Set(prev);
      if (newSet.has(providerId)) {
        newSet.delete(providerId);
      } else {
        newSet.add(providerId);
      }
      return newSet;
    });
  };

  const getProviderAppointments = (providerId: string) => {
    return appointments.filter(apt => apt.providerId === providerId);
  };

  const getProviderReviews = (providerId: string) => {
    return appointmentReviews.filter(review => review.providerId === providerId);
  };

  const handleEditAppointment = (appointment: AppointmentPlan) => {
    setEditingAppointment(appointment);
    setSelectedProviderId(appointment.providerId);
    setShowAppointmentDialog(true);
  };

  const handleDeleteAppointment = async (appointmentId: string) => {
    if (!(await confirmAsync({ title: 'Delete this appointment?', description: 'This action cannot be undone.', confirmText: 'Delete', destructive: true }))) {
      return;
    }

    try {
      await deletePlan(appointmentId);
      toast({ title: 'Appointment deleted' });
    } catch (error) {
      showProblem('The appointment could not be deleted', error);
    }
  };

  const handleEditReview = (review: AppointmentReviewRecord) => {
    setEditingReview(review);
    setSelectedProviderId(review.providerId);
    setShowReviewDialog(true);
  };

  const handleDeleteReview = async (reviewId: string) => {
    if (!(await confirmAsync({ title: 'Delete this appointment review?', description: 'This action cannot be undone.', confirmText: 'Delete', destructive: true }))) {
      return;
    }

    try {
      await deleteReview(reviewId);
      toast({ title: 'Review deleted' });
    } catch (error) {
      showProblem('The review could not be deleted', error);
    }
  };

  // Get all unique tags from providers for filtering
  const allTags = Array.from(new Set(providers.flatMap(p => p.tags || [])));

  // Filter providers by selected tag
  const filteredProviders = selectedTagFilter
    ? providers.filter(p => p.tags?.includes(selectedTagFilter))
    : providers;

  return (
    <AppCanvas currentPage="providers">
      <div className="max-w-6xl mx-auto space-y-6">
        <header className="text-center">
          <h1 className="text-3xl font-bold mb-2 flex items-center justify-center gap-2">
            <Stethoscope className="h-8 w-8 text-blue-500" />
            Healthcare Providers
          </h1>
          <p className="text-muted-foreground">
            Manage your healthcare team with smart text parsing
          </p>
        </header>

        {/* Tag Filter */}
        {allTags.length > 0 && (
          <div className="flex justify-center">
            <div className="flex flex-wrap gap-2 items-center">
              <span className="text-sm text-muted-foreground">Filter by tag:</span>
              <Button
                variant={selectedTagFilter === '' ? 'default' : 'outline'}
                aria-pressed={selectedTagFilter === ''}
                size="sm"
                onClick={() => setSelectedTagFilter('')}
              >
                All ({providers.length})
              </Button>
              {allTags.map((tag) => {
                const count = providers.filter(p => p.tags?.includes(tag)).length;
                return (
                  <Button
                    key={tag}
                    variant={selectedTagFilter === tag ? 'default' : 'outline'}
                    aria-pressed={selectedTagFilter === tag}
                    size="sm"
                    onClick={() => setSelectedTagFilter(tag)}
                  >
                    {tag} ({count})
                  </Button>
                );
              })}
            </div>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex justify-center gap-4">
          <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
            <DialogTrigger asChild>
              <Button className="gap-2" onClick={resetForm}>
                <Plus className="h-4 w-4" />
                Add Provider
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[90dvh] overflow-y-auto">
              <KeyboardAvoidingWrapper>
              <DialogHeader>
                <DialogTitle>{editingProvider ? 'Edit Healthcare Provider' : 'Add Healthcare Provider'}</DialogTitle>
                <DialogDescription>
                  {editingProvider ? 'Update provider information' : 'Add a new provider manually or by pasting information from their website'}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4">
                {/* Input Method Selection */}
                <div className="flex gap-2">
                  <Button
                    variant={inputMethod === 'manual' ? 'default' : 'outline'}
                    aria-pressed={inputMethod === 'manual'}
                    size="sm"
                    onClick={() => setInputMethod('manual')}
                    className="gap-2"
                  >
                    <Edit3 className="h-3 w-3" />
                    Manual Entry
                  </Button>
                  <Button
                    variant={inputMethod === 'paste' ? 'default' : 'outline'}
                    aria-pressed={inputMethod === 'paste'}
                    size="sm"
                    onClick={() => setShowParseDialog(true)}
                    className="gap-2"
                  >
                    <Sparkles className="h-3 w-3" />
                    Paste & Parse
                  </Button>
                </div>

                <Separator />

                {/* Manual Entry Form */}
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="name">Provider Name *</Label>
                    <Input
                      id="name"
                      value={formData.name || ''}
                      onChange={(e) => handleInputChange('name', e.target.value)}
                      placeholder="Dr. Jane Smith"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="specialty">Specialty</Label>
                    <Input
                      id="specialty"
                      value={formData.specialty || ''}
                      onChange={(e) => handleInputChange('specialty', e.target.value)}
                      placeholder="Family Medicine"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="organization">Organization</Label>
                    <Input
                      id="organization"
                      value={formData.organization || ''}
                      onChange={(e) => handleInputChange('organization', e.target.value)}
                      placeholder="Regional Medical Group"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="phone">Phone Number</Label>
                    <div className="flex gap-2">
                      <Input
                        id="phone"
                        type="tel"
                        value={formData.phone || ''}
                        onChange={(e) => handleInputChange('phone', e.target.value)}
                        placeholder="(555) 123-4567"
                      />
                      {formData.phone && (
                        <Button
                          aria-label="Call this number"
                          size="sm"
                          variant="outline"
                          onClick={() => openExternal(`tel:${formData.phone}`)}
                        >
                          <Phone className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </div>

                  <div className="space-y-2 md:col-span-2">
                    <Label htmlFor="address">Full Address</Label>
                    <Textarea
                      id="address"
                      value={formData.address || ''}
                      onChange={(e) => handleInputChange('address', e.target.value)}
                      placeholder="123 Main Street, Suite 100, Anytown, ST 12345"
                      rows={3}
                      className="resize-none"
                    />
                    <p className="text-xs text-muted-foreground">
                      💡 Include full address with city, state, and ZIP for best maps integration
                    </p>
                  </div>



                  <div className="space-y-2">
                    <Label htmlFor="website">Website</Label>
                    <Input
                      id="website"
                      type="url"
                      value={formData.website || ''}
                      onChange={(e) => handleInputChange('website', e.target.value)}
                      placeholder="https://..."
                    />
                  </div>

                  <div className="space-y-2 md:col-span-2">
                    <Label htmlFor="notes">Notes</Label>
                    <Textarea
                      id="notes"
                      value={formData.notes || ''}
                      onChange={(e) => handleInputChange('notes', e.target.value)}
                      placeholder="Additional notes about this provider..."
                      rows={3}
                    />
                  </div>

                  <div className="space-y-2 md:col-span-2">
                    <Label htmlFor="tags">Tags</Label>
                    <TagInput
                      value={formData.tags || []}
                      onChange={(newTags: string[]) => setFormData(prev => ({ ...prev, tags: newTags }))}
                      placeholder="Add tags like 'endo', 'primary', 'therapist'..."
                      maxTags={10}
                    />
                    <p className="text-xs text-muted-foreground">
                      💡 Tag providers by specialty, relationship, or any way that helps you organize them
                    </p>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex justify-end gap-2 pt-4">
                  <Button
                    variant="outline"
                    onClick={() => setShowAddDialog(false)}
                  >
                    Cancel
                  </Button>
                  <Button
                    onClick={editingProvider ? handleUpdateProvider : handleSaveProvider}
                    disabled={!formData.name}
                    className="gap-2"
                  >
                    <Save className="h-4 w-4" />
                    {editingProvider ? 'Update Provider' : 'Save Provider'}
                  </Button>
                </div>
              </div>
              </KeyboardAvoidingWrapper>
            </DialogContent>
          </Dialog>


        </div>

        {/* Parse Dialog */}
        <Dialog open={showParseDialog} onOpenChange={setShowParseDialog}>
          <DialogContent className="max-w-3xl max-h-[90dvh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Sparkles className="h-5 w-5" />
                Parse Provider Information
              </DialogTitle>
              <DialogDescription>
                Paste provider information from any healthcare website and we'll extract the details automatically
              </DialogDescription>
            </DialogHeader>

            <TextParserComponent
              config={providerParserConfig}
              onParsed={handleParsedData}
              placeholder="Paste provider information from any healthcare website..."
              showPreview={true}
              allowManualEdit={true}
            />
          </DialogContent>
        </Dialog>

        {/* Providers List */}
        {providers.length === 0 ? (
          <Card className="p-8 text-center">
            <Stethoscope className="h-12 w-12 mx-auto mb-4 text-muted-foreground opacity-50" />
            <h3 className="text-lg font-medium mb-2">No providers added yet</h3>
            <p className="text-muted-foreground mb-4">
              Add your first healthcare provider to get started
            </p>
            <Button onClick={() => setShowAddDialog(true)} className="gap-2">
              <Plus className="h-4 w-4" />
              Add Your First Provider
            </Button>
          </Card>
        ) : filteredProviders.length === 0 ? (
          <Card className="p-8 text-center">
            <Stethoscope className="h-12 w-12 mx-auto mb-4 text-muted-foreground opacity-50" />
            <h3 className="text-lg font-medium mb-2">No providers found with tag "{selectedTagFilter}"</h3>
            <p className="text-muted-foreground mb-4">
              Try a different tag or clear the filter to see all providers
            </p>
            <Button onClick={() => setSelectedTagFilter('')} variant="outline">
              Clear Filter
            </Button>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filteredProviders.map((provider) => (
              <Card key={provider.id} className="p-4">
                <div className="space-y-3">
                  <div className="flex items-start justify-between">
                    <div className="flex-1 min-w-0 pr-2">
                      <h3 className="font-semibold break-words">{provider.name}</h3>
                      {provider.specialty && (
                        <p className="text-sm text-muted-foreground break-words">{provider.specialty}</p>
                      )}
                      {provider.organization && (
                        <p className="text-sm text-blue-600 break-words leading-relaxed">{provider.organization}</p>
                      )}
                    </div>
                    <div className="flex gap-1 flex-shrink-0">
                      <Button
                        aria-label={`Medical timeline for ${provider.name}`}
                        variant="ghost"
                        size="sm"
                        onClick={() => router.push(`/timeline?provider=${provider.id}`)}
                        className="text-purple-600 hover:text-purple-700"
                        title="View Medical Timeline"
                      >
                        <Clock className="h-4 w-4" />
                      </Button>
                      <EditEntryButton
                        what={provider.name}
                        variant="ghost"
                        size="sm"
                        onClick={() => handleEditProvider(provider)}
                        className="text-blue-600 hover:text-blue-700"
                      >
                        <Edit3 className="h-4 w-4" />
                      </EditEntryButton>
                      <DeleteEntryButton
                        what={provider.name} asksItself
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDeleteProvider(provider)}
                        className="text-red-600 hover:text-red-700"
                      >
                        <Trash2 className="h-4 w-4" />
                      </DeleteEntryButton>
                    </div>
                  </div>

                  {/* Tags */}
                  {provider.tags && provider.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {provider.tags.map((tag, index) => (
                        <Badge key={index} variant="secondary" className="text-xs">
                          {tag}
                        </Badge>
                      ))}
                    </div>
                  )}

                  {provider.phone && (
                    <div className="flex items-center gap-2">
                      <Phone className="h-4 w-4 text-muted-foreground" />
                      <Button
                        variant="link"
                        size="sm"
                        className="p-0 h-auto text-sm"
                        onClick={() => openExternal(`tel:${provider.phone}`)}
                      >
                        {provider.phone}
                      </Button>
                    </div>
                  )}

                  {provider.address && (
                    <div className="flex items-start gap-2">
                      <MapPin className="h-4 w-4 text-muted-foreground mt-0.5 flex-shrink-0" />
                      <Button
                        variant="link"
                        size="sm"
                        className="p-0 h-auto text-sm text-left justify-start break-words whitespace-normal leading-relaxed"
                        onClick={() => {
                          openExternal(`https://maps.google.com/maps?q=${encodeURIComponent(provider.address)}`);
                        }}
                      >
                        <div className="text-left break-words">
                          {provider.address}
                        </div>
                      </Button>
                    </div>
                  )}

                  {provider.website && (
                    <div className="flex items-center gap-2">
                      <Globe className="h-4 w-4 text-muted-foreground" />
                      <Button
                        variant="link"
                        size="sm"
                        className="p-0 h-auto text-sm"
                        onClick={() => provider.website && openExternal(provider.website)}
                      >
                        Visit Website
                      </Button>
                    </div>
                  )}



                  {provider.notes && (
                    <div className="text-xs text-muted-foreground bg-[var(--surface-1,#f9fafb)] p-2 rounded">
                      {provider.notes}
                    </div>
                  )}

                  {/* Integrated Appointments Section */}
                  <div className="pt-2 border-t space-y-2">
                    {/* Appointment Action Buttons */}
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        className="flex-1 gap-2"
                        onClick={() => handlePlanAppointment(provider.id)}
                      >
                        <Calendar className="h-4 w-4" />
                        Plan Appointment
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="flex-1 gap-2"
                        onClick={() => handleReviewAppointment(provider.id)}
                      >
                        <FileText className="h-4 w-4" />
                        Review
                      </Button>
                    </div>

                    {/* Appointments & Reviews Summary & Toggle */}
                    {(() => {
                      const providerAppointments = getProviderAppointments(provider.id);
                      const providerReviews = getProviderReviews(provider.id);
                      const upcomingCount = providerAppointments.filter(apt => isUpcoming(apt.appointmentDate)).length;
                      const pastCount = providerAppointments.length - upcomingCount;
                      const reviewCount = providerReviews.length;

                      if (providerAppointments.length > 0 || reviewCount > 0) {
                        return (
                          <div>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="w-full justify-between text-xs"
                              onClick={() => toggleProviderExpansion(provider.id)}
                            >
                              <span>
                                {upcomingCount > 0 && `${upcomingCount} upcoming`}
                                {upcomingCount > 0 && (pastCount > 0 || reviewCount > 0) && ', '}
                                {pastCount > 0 && `${pastCount} past`}
                                {pastCount > 0 && reviewCount > 0 && ', '}
                                {reviewCount > 0 && `${reviewCount} review${reviewCount !== 1 ? 's' : ''}`}
                              </span>
                              <span>{expandedProviders.has(provider.id) ? '▼' : '▶'}</span>
                            </Button>
                            {/* Expanded Appointments List */}
                            {expandedProviders.has(provider.id) && (
                              <div className="space-y-2 mt-2">
                                {providerAppointments
                                  .sort((a, b) => new Date(b.appointmentDate).getTime() - new Date(a.appointmentDate).getTime())
                                  .map((appointment) => (
                                    <div key={appointment.id} className="text-xs p-2 bg-[var(--surface-1,#f9fafb)] rounded">
                                      <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-1">
                                          {isUpcoming(appointment.appointmentDate) ? (
                                            <Calendar className="h-3 w-3 text-blue-500" />
                                          ) : (
                                            <CheckCircle className="h-3 w-3 text-green-500" />
                                          )}
                                          <span className="font-medium">
                                            {formatDate(appointment.appointmentDate)}
                                          </span>
                                          {appointment.appointmentTime && (
                                            <>
                                              <Clock className="h-3 w-3 text-muted-foreground ml-1" />
                                              <span>{appointment.appointmentTime}</span>
                                            </>
                                          )}
                                        </div>
                                        <div className="flex gap-1 items-center">
                                          {/* Show on all appointments — past ones can go on the calendar as a history record too */}
                                          <AddToCalendarButton
                                              compact
                                              event={{
                                                title: `Appointment: ${appointment.providerName}`,
                                                description: [
                                                  appointment.appointmentGoals && `Goals:\n${appointment.appointmentGoals}`,
                                                  appointment.newSymptoms && `Symptoms to discuss:\n${appointment.newSymptoms}`,
                                                  appointment.questionsToAsk && `Questions:\n${appointment.questionsToAsk}`,
                                                ].filter(Boolean).join('\n\n'),
                                                start: appointment.appointmentTime
                                                  ? `${appointment.appointmentDate}T${appointment.appointmentTime}:00`
                                                  : `${appointment.appointmentDate}T09:00:00`,
                                                durationMinutes: 60,
                                                reminderMinutesBefore: (appointment.reminderDays || 1) * 24 * 60,
                                              }}
                                              filename={`appt-${(appointment.providerName ?? 'provider').replace(/\W+/g, '-').toLowerCase()}-${appointment.appointmentDate}.ics`}
                                            />
                                          <EditEntryButton
                                            what={`appointment with ${appointment.providerName}`} entry={{ date: appointment.appointmentDate, time: appointment.appointmentTime }}
                                            variant="ghost"
                                            size="sm"
                                            className="h-6 w-6 p-0 text-blue-600 hover:text-blue-700"
                                            onClick={() => handleEditAppointment(appointment)}
                                          >
                                            <Edit3 className="h-3 w-3" />
                                          </EditEntryButton>
                                          <DeleteEntryButton
                                            what={`appointment with ${appointment.providerName}`} entry={{ date: appointment.appointmentDate, time: appointment.appointmentTime }} asksItself
                                            variant="ghost"
                                            size="sm"
                                            className="h-6 w-6 p-0 text-red-600 hover:text-red-700"
                                            onClick={() => handleDeleteAppointment(appointment.id)}
                                          >
                                            <Trash2 className="h-3 w-3" />
                                          </DeleteEntryButton>
                                        </div>
                                      </div>
                                      {appointment.appointmentGoals && (
                                        <p className="text-muted-foreground mt-1 line-clamp-1">
                                          {appointment.appointmentGoals}
                                        </p>
                                      )}
                                    </div>
                                  ))}

                                {/* Reviews Section */}
                                {providerReviews.length > 0 && (
                                  <>
                                    <div className="text-xs font-medium text-muted-foreground mt-3 mb-2 border-t pt-2">
                                      📝 Reviews
                                    </div>
                                    {providerReviews
                                      .sort((a, b) => new Date(b.appointmentDate).getTime() - new Date(a.appointmentDate).getTime())
                                      .map((review) => (
                                        <div key={review.id} className="text-xs p-2 bg-success/10 rounded">
                                          <div className="flex items-center justify-between">
                                            <div className="flex items-center gap-1">
                                              <Star className="h-3 w-3 text-yellow-500" />
                                              <span className="font-medium">
                                                {formatDate(review.appointmentDate)}
                                              </span>
                                              <span className="text-muted-foreground">
                                                ({review.overallRating}/5 stars)
                                              </span>
                                            </div>
                                            <div className="flex gap-1">
                                              <EditEntryButton
                                                what={`review of ${review.providerName}`} entry={{ date: review.appointmentDate }}
                                                variant="ghost"
                                                size="sm"
                                                className="h-6 w-6 p-0 text-blue-600 hover:text-blue-700"
                                                onClick={() => handleEditReview(review)}
                                              >
                                                <Edit3 className="h-3 w-3" />
                                              </EditEntryButton>
                                              <DeleteEntryButton
                                                what={`review of ${review.providerName}`} entry={{ date: review.appointmentDate }} asksItself
                                                variant="ghost"
                                                size="sm"
                                                className="h-6 w-6 p-0 text-red-600 hover:text-red-700"
                                                onClick={() => handleDeleteReview(review.id)}
                                              >
                                                <Trash2 className="h-3 w-3" />
                                              </DeleteEntryButton>
                                            </div>
                                          </div>
                                          {review.wentWell && (
                                            <p className="text-muted-foreground mt-1 line-clamp-1">
                                              ✅ {review.wentWell}
                                            </p>
                                          )}
                                        </div>
                                      ))}
                                  </>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      }
                      return null;
                    })()}
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}

        {/* Appointment Planning Dialog */}
        <Dialog open={showAppointmentDialog} onOpenChange={setShowAppointmentDialog}>
          <DialogContent className="max-w-6xl max-h-[90dvh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>
                {editingAppointment ? 'Edit Appointment Plan' : 'Plan New Appointment'}
              </DialogTitle>
              <DialogDescription>
                {editingAppointment ? 'Update your appointment preparation' : 'Prepare for your upcoming appointment with smart data import'}
              </DialogDescription>
            </DialogHeader>
            <AppointmentPlanner
              onSave={handleSaveAppointment}
              existingPlan={editingAppointment || undefined}
              preSelectedProviderId={selectedProviderId}
            />
          </DialogContent>
        </Dialog>

        {/* Appointment Review Dialog */}
        <Dialog open={showReviewDialog} onOpenChange={setShowReviewDialog}>
          <DialogContent className="max-w-6xl max-h-[90dvh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>
                {editingReview ? 'Edit Appointment Review' : 'Review Recent Appointment'}
              </DialogTitle>
              <DialogDescription>
                {editingReview ? 'Update your appointment review' : 'Record details about your recent appointment'}
              </DialogDescription>
            </DialogHeader>
            <AppointmentReview
              onSave={handleSaveReview}
              existingReview={editingReview || undefined}
              preSelectedProviderId={selectedProviderId}
            />
          </DialogContent>
        </Dialog>

        <div className="text-center">
          <Button variant="outline" asChild>
            <Link href="/manage">
              ← Back to Manage
            </Link>
          </Button>
        </div>
      </div>
    </AppCanvas>
  );
}
