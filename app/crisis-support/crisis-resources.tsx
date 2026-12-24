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
"use client"

import React, { useState } from 'react'
import { openExternal } from '@/lib/open-external'
import { TapToCall, TapToText } from '@/components/tap-to-reach'
import { parseTextInstruction } from '@/lib/services/crisis-contact'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { 
  Phone, 
  Globe, 
  Clock, 
  MapPin, 
  Heart, 
  Shield, 
  Users,
  Search,
  ExternalLink,
  Star,
  Lock,
  MessageSquare
} from 'lucide-react'
import { CRISIS_RESOURCES } from './crisis-constants'
import { useEmergencyInfo } from '@/lib/emergency/use-emergency-info'
import { firstCallLine } from '@/lib/emergency/emergency-info'
import { CrisisResource } from './crisis-types'

export function CrisisResources() {
  const [searchTerm, setSearchTerm] = useState('')
  const [filterCategory, setFilterCategory] = useState<string>('all')
  const [filterType, setFilterType] = useState<string>('all')
  const [filterCountry, setFilterCountry] = useState<string>('all')
  // 🌍 the numbers for where the user said they are (picker on the crisis page)
  const emergency = useEmergencyInfo()
  const crisisLine = firstCallLine(emergency)

  // Filter resources based on search and filters
  const filteredResources = CRISIS_RESOURCES.filter(resource => {
    const matchesSearch = searchTerm === '' || 
      resource.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      resource.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
      resource.specialties.some(specialty => 
        specialty.toLowerCase().includes(searchTerm.toLowerCase())
      )

    const matchesCategory = filterCategory === 'all' || resource.category === filterCategory
    const matchesType = filterType === 'all' || resource.type === filterType
    const matchesCountry = filterCountry === 'all' || resource.country === filterCountry

    return matchesSearch && matchesCategory && matchesType && matchesCountry
  })

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'hotline': return <Phone className="h-4 w-4" />
      case 'chat': return <Users className="h-4 w-4" />
      case 'text': return <Users className="h-4 w-4" />
      case 'website': return <Globe className="h-4 w-4" />
      case 'app': return <Star className="h-4 w-4" />
      default: return <Heart className="h-4 w-4" />
    }
  }

  const getCategoryColor = (category: string) => {
    switch (category) {
      case 'suicide': return 'bg-destructive/15 text-destructive'
      case 'mental-health': return 'bg-blue-100 text-blue-800'
      case 'substance': return 'bg-purple-100 text-purple-800'
      case 'domestic-violence': return 'bg-orange-100 text-orange-800'
      case 'sexual-assault': return 'bg-pink-100 text-pink-800'
      case 'lgbtq': return 'bg-rainbow-100 text-rainbow-800'
      case 'youth': return 'bg-green-100 text-green-800'
      case 'veterans': return 'bg-indigo-100 text-indigo-800'
      case 'eating-disorders': return 'bg-yellow-100 text-yellow-800'
      case 'poison': return 'bg-emerald-100 text-emerald-800'
      default: return 'bg-[var(--surface-1,#f3f4f6)] text-[var(--text-main)]'
    }
  }

  const openWebsite = (url: string) => {
    openExternal(url)
  }

  return (
    <div className="space-y-6">
      {/* Emergency Banner */}
      <Card className="border-destructive/40 bg-destructive/10">
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
            <Shield className="h-6 w-6 text-destructive shrink-0" />
            <div className="flex-1">
              <div className="font-bold text-destructive">In Immediate Danger?</div>
              <div className="text-sm text-foreground">
                Call {emergency.emergencyNumber} ({emergency.regionName}{emergency.emergencyNote ? `; ${emergency.emergencyNote}` : ''}) immediately.
              </div>
            </div>
            <Button asChild
              variant="destructive"
              className="sm:ml-auto w-full sm:w-auto"
            >
              {/* 🔀 merge (BAce, 2026-12-13): real tap-to-call link (CHA-771) to THIS person's emergency number (free-forever) */}
              <TapToCall phone={emergency.emergencyNumber} who="emergency services">
              <Phone className="h-4 w-4 mr-2" />
              Call {emergency.emergencyNumber}
              </TapToCall>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Quick Access - the first crisis line for where the user is */}
      {crisisLine?.call && (
      <Card className="border-info/40 bg-info/10">
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
            <Heart className="h-6 w-6 text-info shrink-0" />
            <div className="flex-1">
              <div className="font-bold text-info">{crisisLine.name}</div>
              <div className="text-sm text-foreground">
                {crisisLine.note ?? 'Free, confidential support for people in distress'}
              </div>
            </div>
            <Button asChild
              variant="default"
              className="sm:ml-auto w-full sm:w-auto"
            >
              {/* 🔀 merge: real tap-to-call link (CHA-771) to the crisis line for where this person is (free-forever) */}
              <TapToCall phone={crisisLine.call!} who={crisisLine.name}>
              <Phone className="h-4 w-4 mr-2" />
              Call {crisisLine.call}
              </TapToCall>
            </Button>
          </div>
        </CardContent>
      </Card>
      )}

      {/* Filter Controls */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Search className="h-5 w-5" />
            Find Crisis Resources
          </CardTitle>
          {/* CHA-268: transparency notice — Command is local-first. The resource
              list ships with the app and is filtered on-device, so browsing it
              never phones home. The only moment anything leaves your device is
              when YOU choose to reach out (Call / Visit), and that goes straight
              to the service, not through us. Say so plainly, especially here. */}
          <p className="flex items-start gap-2 text-xs text-muted-foreground mt-2">
            <Lock className="h-3.5 w-3.5 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              <span className="font-medium text-foreground">Private by design:</span>{' '}
              this list lives on your device — searching and filtering it uses no
              internet and shares nothing. Tapping{' '}
              <span className="font-medium">Call</span> or{' '}
              <span className="font-medium">Visit</span> opens your phone or
              browser to connect you directly with that service; Command never
              tracks your location or sends your data anywhere.
            </span>
          </p>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label htmlFor="crisis-resources-search" className="text-sm font-medium mb-2 block">Search</label>
              <Input id="crisis-resources-search"
                placeholder="Search resources..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            
            <div>
              <label htmlFor="crisis-resources-category" className="text-sm font-medium mb-2 block">Category</label>
              <Select value={filterCategory} onValueChange={setFilterCategory}>
                <SelectTrigger id="crisis-resources-category">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Categories</SelectItem>
                  <SelectItem value="suicide">Suicide Prevention</SelectItem>
                  <SelectItem value="mental-health">Mental Health</SelectItem>
                  <SelectItem value="substance">Substance Abuse</SelectItem>
                  <SelectItem value="domestic-violence">Domestic Violence</SelectItem>
                  <SelectItem value="sexual-assault">Sexual Assault</SelectItem>
                  <SelectItem value="lgbtq">LGBTQ+ Support</SelectItem>
                  <SelectItem value="youth">Youth Support</SelectItem>
                  <SelectItem value="veterans">Veterans</SelectItem>
                  <SelectItem value="eating-disorders">Eating Disorders</SelectItem>
                  <SelectItem value="poison">Poison / Overdose</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <label htmlFor="crisis-resources-type" className="text-sm font-medium mb-2 block">Type</label>
              <Select value={filterType} onValueChange={setFilterType}>
                <SelectTrigger id="crisis-resources-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Types</SelectItem>
                  <SelectItem value="hotline">Phone Hotline</SelectItem>
                  <SelectItem value="chat">Online Chat</SelectItem>
                  <SelectItem value="text">Text Support</SelectItem>
                  <SelectItem value="website">Website</SelectItem>
                  <SelectItem value="app">Mobile App</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <label htmlFor="crisis-resources-country" className="text-sm font-medium mb-2 block">Country</label>
              <Select value={filterCountry} onValueChange={setFilterCountry}>
                <SelectTrigger id="crisis-resources-country">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Countries</SelectItem>
                  <SelectItem value="US">United States</SelectItem>
                  <SelectItem value="UK">United Kingdom</SelectItem>
                  <SelectItem value="CA">Canada</SelectItem>
                  <SelectItem value="AU">Australia</SelectItem>
                  <SelectItem value="international">International</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Resources List */}
      <div className="space-y-4">
        {filteredResources.length === 0 ? (
          <Card>
            <CardContent className="p-6">
              <div className="text-center space-y-4">
                <div className="text-6xl">🔍</div>
                <div>
                  <h3 className="text-lg font-medium">No resources match your filters</h3>
                  <p className="text-muted-foreground">
                    Try adjusting your search or filter criteria.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        ) : (
          filteredResources.map((resource) => {
            // 💬 "Text HOME to 741741" → the number and the word to send, or null if this resource has no text line
            const textTo = parseTextInstruction(resource.text)
            return (
            <Card key={resource.id} className="hover:shadow-md transition-shadow">
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      {getTypeIcon(resource.type)}
                      <CardTitle className="text-lg">{resource.name}</CardTitle>
                      <Badge className={getCategoryColor(resource.category)}>
                        {resource.category.replace('-', ' ')}
                      </Badge>
                    </div>
                    <p className="text-muted-foreground">{resource.description}</p>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2 shrink-0">
                    {resource.phone && (
                      <Button asChild
                        variant="default"
                        size="sm"
                      >
                        <TapToCall phone={resource.phone} who={resource.name}>
                        <Phone className="h-4 w-4 mr-2" />
                        Call
                        </TapToCall>
                      </Button>
                    )}
                    {textTo && (
                      <Button asChild variant="default" size="sm">
                        <TapToText number={textTo.number} keyword={textTo.keyword || undefined} who={resource.name}>
                          <MessageSquare className="h-4 w-4 mr-2" />
                          Text
                        </TapToText>
                      </Button>
                    )}
                    {resource.website && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openWebsite(resource.website!)}
                      >
                        <ExternalLink className="h-4 w-4 mr-2" />
                        Visit
                      </Button>
                    )}
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {/* Contact Info */}
                  <div className="flex flex-wrap gap-4 text-sm">
                    {resource.phone && (
                      <TapToCall phone={resource.phone} who={resource.name} className="flex items-center gap-1 underline underline-offset-2">
                        <Phone className="h-3 w-3" />
                        <span className="font-mono">{resource.phone}</span>
                      </TapToCall>
                    )}
                    {resource.text && (
                      textTo ? (
                        <TapToText number={textTo.number} keyword={textTo.keyword || undefined} who={resource.name} className="flex items-center gap-1 underline underline-offset-2">
                          <MessageSquare className="h-3 w-3" />
                          <span>{resource.text}</span>
                        </TapToText>
                      ) : (
                        <div className="flex items-center gap-1">
                          <MessageSquare className="h-3 w-3" />
                          <span>{resource.text}</span>
                        </div>
                      )
                    )}
                    {resource.hours && (
                      <div className="flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        <span>{resource.hours}</span>
                      </div>
                    )}
                    {resource.country && (
                      <div className="flex items-center gap-1">
                        <MapPin className="h-3 w-3" />
                        <span>{resource.country}</span>
                      </div>
                    )}
                    {resource.cost && (
                      <Badge variant="outline" className="text-xs">
                        {resource.cost}
                      </Badge>
                    )}
                  </div>

                  {/* Languages */}
                  {resource.languages && resource.languages.length > 0 && (
                    <div>
                      <span className="text-sm font-medium">Languages: </span>
                      <span className="text-sm text-muted-foreground">
                        {resource.languages.join(', ')}
                      </span>
                    </div>
                  )}

                  {/* Specialties */}
                  {resource.specialties && resource.specialties.length > 0 && (
                    <div>
                      <div className="text-sm font-medium mb-1">Specialties:</div>
                      <div className="flex flex-wrap gap-1">
                        {resource.specialties.map((specialty, index) => (
                          <Badge key={index} variant="outline" className="text-xs">
                            {specialty}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          )})
        )}
      </div>

      {/* Footer Message */}
      <Card className="border-purple-500/30 bg-purple-500/12">
        <CardContent className="p-4">
          <div className="text-center">
            <Heart className="h-6 w-6 mx-auto mb-2 text-purple-600" />
            <div className="font-medium text-foreground">You Are Not Alone</div>
            <div className="text-sm text-foreground">
              These resources exist because people care about you. Reaching out for help is a sign of strength, not weakness. 💜
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
