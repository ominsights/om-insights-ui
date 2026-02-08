/**
 * Landing Page Component
 * Marketing landing page for OmInsights
 */

import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-landing',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './landing.component.html',
  styleUrl: './landing.component.scss'
})
export class LandingComponent {
  features = [
    {
      icon: '⚡',
      title: 'Instant Responses',
      description: 'Your customers get answers in under 3 seconds, 24 hours a day, 7 days a week.',
      bgColor: 'bg-yellow-100'
    },
    {
      icon: '🎯',
      title: '100% Accurate',
      description: 'Only uses your verified business data. No hallucinations, no wrong information.',
      bgColor: 'bg-blue-100'
    },
    {
      icon: '📱',
      title: 'WhatsApp Native',
      description: 'Works directly on WhatsApp - where your customers already are.',
      bgColor: 'bg-green-100'
    },
    {
      icon: '🏪',
      title: 'Built for Indian SMBs',
      description: 'Designed specifically for cafes, restaurants, clinics, salons, and retail stores.',
      bgColor: 'bg-purple-100'
    },
    {
      icon: '🔒',
      title: 'Your Data, Your Control',
      description: 'You review and approve all information before it goes live.',
      bgColor: 'bg-red-100'
    },
    {
      icon: '📊',
      title: 'Smart Analytics',
      description: 'See what customers are asking and improve your business.',
      bgColor: 'bg-indigo-100'
    }
  ];

  steps = [
    {
      number: 1,
      title: 'Register Your Business',
      description: 'Sign up and tell us about your business. Takes just 2 minutes.',
      image: 'small-business.png'
    },
    {
      number: 2,
      title: 'We Set Up Your Assistant',
      description: 'We automatically gather your business info and create your AI assistant.',
      image: 'happy_business_owner.png'
    },
    {
      number: 3,
      title: 'Go Live & Relax',
      description: 'Your WhatsApp assistant handles customer queries while you focus on your business.',
      image: 'chat_while_sleep.png'
    }
  ];
}
