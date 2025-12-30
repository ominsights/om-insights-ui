/**
 * Landing Page Component
 * Beautiful, modern landing page for OmInsights
 */

import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-landing',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <!-- Navigation -->
    <nav class="fixed top-0 left-0 right-0 z-50 bg-white/80 backdrop-blur-xl border-b border-gray-100">
      <div class="max-w-7xl mx-auto px-6 lg:px-8">
        <div class="flex items-center justify-between h-20">
          <!-- Logo -->
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-xl gradient-primary flex items-center justify-center">
              <span class="text-white font-bold text-xl">O</span>
            </div>
            <span class="text-2xl font-bold text-gray-900">OmInsights</span>
          </div>
          
          <!-- Nav Links -->
          <div class="hidden md:flex items-center gap-8">
            <a href="#features" class="text-gray-600 hover:text-gray-900 font-medium transition-colors">Features</a>
            <a href="#how-it-works" class="text-gray-600 hover:text-gray-900 font-medium transition-colors">How it Works</a>
            <a href="#pricing" class="text-gray-600 hover:text-gray-900 font-medium transition-colors">Pricing</a>
          </div>
          
          <!-- CTA Buttons -->
          <div class="flex items-center gap-4">
            <a routerLink="/login" class="text-gray-700 font-semibold hover:text-gray-900 transition-colors">
              Login
            </a>
            <a routerLink="/register" class="btn-primary btn-md">
              Get Started Free
            </a>
          </div>
        </div>
      </div>
    </nav>
    
    <!-- Hero Section -->
    <section class="relative min-h-screen pt-32 pb-20 overflow-hidden gradient-mesh">
      <!-- Background Elements -->
      <div class="absolute top-20 right-10 w-72 h-72 bg-blue-400/20 rounded-full blur-3xl animate-float"></div>
      <div class="absolute bottom-20 left-10 w-96 h-96 bg-purple-400/20 rounded-full blur-3xl animate-float" style="animation-delay: 2s"></div>
      
      <div class="max-w-7xl mx-auto px-6 lg:px-8">
        <div class="grid lg:grid-cols-2 gap-16 items-center">
          <!-- Left Content -->
          <div class="animate-slide-up">
            <!-- Badge -->
            <div class="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-blue-50 border border-blue-100 mb-8">
              <span class="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
              <span class="text-sm font-medium text-blue-700">Now serving 500+ businesses in India</span>
            </div>
            
            <!-- Headline -->
            <h1 class="text-5xl lg:text-6xl font-extrabold text-gray-900 leading-tight mb-6">
              Never Miss a
              <span class="text-gradient"> Customer Message</span>
              Again
            </h1>
            
            <p class="text-xl text-gray-600 mb-10 leading-relaxed">
              Give your business a smart WhatsApp assistant that answers customer questions 
              <span class="font-semibold text-gray-900">instantly, accurately, 24×7</span> — 
              while you focus on what matters.
            </p>
            
            <!-- CTA Buttons -->
            <div class="flex flex-wrap gap-4 mb-12">
              <a routerLink="/register" class="btn-primary btn-lg group">
                Register Your Business
                <svg class="w-5 h-5 group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 8l4 4m0 0l-4 4m4-4H3"/>
                </svg>
              </a>
              <a href="#how-it-works" class="btn-secondary btn-lg">
                See How It Works
              </a>
            </div>
            
            <!-- Trust Indicators -->
            <div class="flex items-center gap-8">
              <div class="flex -space-x-3">
                @for (i of [1,2,3,4,5]; track i) {
                  <div class="w-10 h-10 rounded-full border-2 border-white bg-gradient-to-br from-blue-400 to-purple-500 flex items-center justify-center text-white text-xs font-bold">
                    {{ ['R', 'S', 'A', 'P', 'M'][i-1] }}
                  </div>
                }
              </div>
              <div>
                <div class="flex items-center gap-1 text-yellow-500">
                  @for (i of [1,2,3,4,5]; track i) {
                    <svg class="w-5 h-5 fill-current" viewBox="0 0 20 20">
                      <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z"/>
                    </svg>
                  }
                </div>
                <p class="text-sm text-gray-600">Loved by 500+ business owners</p>
              </div>
            </div>
          </div>
          
          <!-- Right Content - Hero Image -->
          <div class="relative animate-slide-up" style="animation-delay: 0.2s">
            <!-- Phone Mockup with WhatsApp -->
            <div class="relative mx-auto w-80">
              <!-- Phone Frame -->
              <div class="relative bg-gray-900 rounded-[3rem] p-3 shadow-2xl shadow-gray-900/30">
                <div class="bg-white rounded-[2.5rem] overflow-hidden">
                  <!-- WhatsApp Header -->
                  <div class="bg-[#075E54] px-4 py-3 flex items-center gap-3">
                    <div class="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center">
                      <span class="text-white font-bold">DM</span>
                    </div>
                    <div>
                      <p class="text-white font-semibold text-sm">Drunken Monkey</p>
                      <p class="text-white/70 text-xs">Online</p>
                    </div>
                  </div>
                  
                  <!-- Chat Messages -->
                  <div class="bg-[#ECE5DD] p-4 min-h-[400px] space-y-3">
                    <!-- Customer Message -->
                    <div class="flex justify-end">
                      <div class="bg-[#DCF8C6] rounded-lg rounded-tr-none px-3 py-2 max-w-[80%] shadow-sm">
                        <p class="text-sm text-gray-800">Do you have vegan smoothies? 🌱</p>
                        <p class="text-[10px] text-gray-500 text-right mt-1">10:30 AM</p>
                      </div>
                    </div>
                    
                    <!-- AI Response -->
                    <div class="flex justify-start">
                      <div class="bg-white rounded-lg rounded-tl-none px-3 py-2 max-w-[80%] shadow-sm">
                        <p class="text-sm text-gray-800">
                          Yes! We have 5 delicious vegan options 🥤
                        </p>
                        <p class="text-sm text-gray-800 mt-2">
                          <span class="font-medium">1. Green Goddess</span> - ₹180<br>
                          <span class="font-medium">2. Berry Blast</span> - ₹190<br>
                          <span class="font-medium">3. Tropical Paradise</span> - ₹200
                        </p>
                        <p class="text-sm text-gray-800 mt-2">
                          Would you like to know more about any of these? 😊
                        </p>
                        <p class="text-[10px] text-gray-500 text-right mt-1">10:30 AM ✓✓</p>
                      </div>
                    </div>
                    
                    <!-- Typing Indicator -->
                    <div class="flex justify-end">
                      <div class="bg-[#DCF8C6] rounded-lg rounded-tr-none px-3 py-2 shadow-sm">
                        <p class="text-sm text-gray-800">What's in the Green Goddess?</p>
                        <p class="text-[10px] text-gray-500 text-right mt-1">10:31 AM</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              
              <!-- Floating Badge -->
              <div class="absolute -right-4 top-20 bg-white rounded-2xl shadow-xl p-4 animate-float" style="animation-delay: 1s">
                <div class="flex items-center gap-3">
                  <div class="w-12 h-12 rounded-full bg-green-100 flex items-center justify-center">
                    <svg class="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 10V3L4 14h7v7l9-11h-7z"/>
                    </svg>
                  </div>
                  <div>
                    <p class="font-bold text-gray-900">< 3 sec</p>
                    <p class="text-xs text-gray-500">Response time</p>
                  </div>
                </div>
              </div>
              
              <!-- Another Floating Badge -->
              <div class="absolute -left-8 bottom-32 bg-white rounded-2xl shadow-xl p-4 animate-float" style="animation-delay: 2s">
                <div class="flex items-center gap-3">
                  <div class="w-12 h-12 rounded-full bg-blue-100 flex items-center justify-center">
                    <svg class="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/>
                    </svg>
                  </div>
                  <div>
                    <p class="font-bold text-gray-900">100%</p>
                    <p class="text-xs text-gray-500">Accurate info</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
    
    <!-- Logos Section -->
    <section class="py-16 bg-white border-y border-gray-100">
      <div class="max-w-7xl mx-auto px-6 lg:px-8">
        <p class="text-center text-sm font-medium text-gray-500 mb-8">TRUSTED BY BUSINESSES ACROSS INDIA</p>
        <div class="flex flex-wrap justify-center items-center gap-12 opacity-60">
          @for (business of ['Cafes', 'Restaurants', 'Clinics', 'Salons', 'Retail Stores']; track business) {
            <div class="flex items-center gap-2 text-gray-400">
              <div class="w-8 h-8 rounded-lg bg-gray-200"></div>
              <span class="font-semibold">{{ business }}</span>
            </div>
          }
        </div>
      </div>
    </section>
    
    <!-- Features Section -->
    <section id="features" class="py-24 bg-gray-50">
      <div class="max-w-7xl mx-auto px-6 lg:px-8">
        <div class="text-center mb-16">
          <h2 class="text-4xl font-bold text-gray-900 mb-4">
            Everything Your Business Needs
          </h2>
          <p class="text-xl text-gray-600 max-w-2xl mx-auto">
            One platform to handle all your customer conversations automatically
          </p>
        </div>
        
        <div class="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
          @for (feature of features; track feature.title) {
            <div class="bg-white rounded-2xl p-8 shadow-sm hover:shadow-xl transition-all duration-300 hover:-translate-y-1 border border-gray-100">
              <div class="w-14 h-14 rounded-2xl flex items-center justify-center mb-6" [class]="feature.bgColor">
                <span class="text-3xl">{{ feature.icon }}</span>
              </div>
              <h3 class="text-xl font-bold text-gray-900 mb-3">{{ feature.title }}</h3>
              <p class="text-gray-600 leading-relaxed">{{ feature.description }}</p>
            </div>
          }
        </div>
      </div>
    </section>
    
    <!-- How It Works Section -->
    <section id="how-it-works" class="py-24 bg-white">
      <div class="max-w-7xl mx-auto px-6 lg:px-8">
        <div class="text-center mb-16">
          <h2 class="text-4xl font-bold text-gray-900 mb-4">
            Get Started in 3 Simple Steps
          </h2>
          <p class="text-xl text-gray-600">
            Your AI assistant will be live in under 10 minutes
          </p>
        </div>
        
        <div class="grid md:grid-cols-3 gap-8">
          @for (step of steps; track step.number) {
            <div class="relative">
              <!-- Connector Line -->
              @if (step.number < 3) {
                <div class="hidden md:block absolute top-16 left-1/2 w-full h-0.5 bg-gradient-to-r from-blue-500 to-purple-500"></div>
              }
              
              <div class="relative bg-white rounded-2xl p-8 text-center">
                <!-- Step Number -->
                <div class="w-16 h-16 rounded-full gradient-primary flex items-center justify-center text-white text-2xl font-bold mx-auto mb-6 relative z-10">
                  {{ step.number }}
                </div>
                
                <!-- Image -->
                <div class="w-48 h-48 mx-auto mb-6 rounded-2xl overflow-hidden bg-gray-100">
                  <img [src]="step.image" [alt]="step.title" class="w-full h-full object-cover">
                </div>
                
                <h3 class="text-xl font-bold text-gray-900 mb-3">{{ step.title }}</h3>
                <p class="text-gray-600">{{ step.description }}</p>
              </div>
            </div>
          }
        </div>
        
        <div class="text-center mt-12">
          <a routerLink="/register" class="btn-primary btn-lg">
            Start Your Free Trial
          </a>
        </div>
      </div>
    </section>
    
    <!-- Testimonial Section -->
    <section class="py-24 gradient-primary">
      <div class="max-w-4xl mx-auto px-6 lg:px-8 text-center">
        <div class="w-20 h-20 rounded-full bg-white/20 flex items-center justify-center mx-auto mb-8">
          <span class="text-4xl">💬</span>
        </div>
        <blockquote class="text-2xl lg:text-3xl font-medium text-white mb-8 leading-relaxed">
          "Before OmInsights, I was losing customers because I couldn't reply fast enough. 
          Now my WhatsApp handles everything automatically. My sales increased by 40% in just 2 months!"
        </blockquote>
        <div class="flex items-center justify-center gap-4">
          <div class="w-14 h-14 rounded-full bg-white/20 flex items-center justify-center text-white font-bold text-xl">
            RS
          </div>
          <div class="text-left">
            <p class="font-semibold text-white">Rahul Sharma</p>
            <p class="text-white/70">Owner, Drunken Monkey Cafe</p>
          </div>
        </div>
      </div>
    </section>
    
    <!-- CTA Section -->
    <section class="py-24 bg-gray-900">
      <div class="max-w-4xl mx-auto px-6 lg:px-8 text-center">
        <h2 class="text-4xl lg:text-5xl font-bold text-white mb-6">
          Ready to Transform Your Business?
        </h2>
        <p class="text-xl text-gray-400 mb-10">
          Join 500+ businesses already using OmInsights to delight their customers
        </p>
        <div class="flex flex-wrap justify-center gap-4">
          <a routerLink="/register" class="btn-primary btn-lg">
            Get Started Free
          </a>
          <a href="https://wa.me/919876543210" target="_blank" class="btn bg-[#25D366] text-white btn-lg hover:bg-[#128C7E]">
            <svg class="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
              <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
            </svg>
            Chat with Us
          </a>
        </div>
      </div>
    </section>
    
    <!-- Footer -->
    <footer class="bg-gray-900 border-t border-gray-800 py-12">
      <div class="max-w-7xl mx-auto px-6 lg:px-8">
        <div class="flex flex-col md:flex-row justify-between items-center gap-6">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-xl gradient-primary flex items-center justify-center">
              <span class="text-white font-bold text-xl">O</span>
            </div>
            <span class="text-xl font-bold text-white">OmInsights</span>
          </div>
          <p class="text-gray-500 text-sm">
            © 2025 OmInsights. Made with ❤️ in India
          </p>
        </div>
      </div>
    </footer>
  `,
  styles: [`
    :host {
      display: block;
    }
  `]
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
      image: 'app/assets/small-business.png'
    },
    {
      number: 2,
      title: 'We Set Up Your Assistant',
      description: 'We automatically gather your business info and create your AI assistant.',
      image: 'app/assets/happy_business_owner.png'
    },
    {
      number: 3,
      title: 'Go Live & Relax',
      description: 'Your WhatsApp assistant handles customer queries while you focus on your business.',
      image: 'app/assets/chat_while_sleep.png'
    }
  ];
}
