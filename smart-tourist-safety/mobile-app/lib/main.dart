import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:hive_flutter/hive_flutter.dart';

import 'core/config/app_config.dart';
import 'core/theme/app_theme.dart';
import 'core/router/app_router.dart';
import 'services/notification_service.dart';
import 'services/location_service.dart';
import 'providers/auth_provider.dart';

void main() async {
  WidgetsFlutterBinding.ensureInitialized();
  
  // Initialize services
  await _initializeServices();
  
  // Set preferred orientations
  await SystemChrome.setPreferredOrientations([
    DeviceOrientation.portraitUp,
    DeviceOrientation.portraitDown,
  ]);

  runApp(
    const ProviderScope(
      child: SmartTouristSafetyApp(),
    ),
  );
}

Future<void> _initializeServices() async {
  try {
    // Initialize Hive for local storage
    await Hive.initFlutter();
    
    // Initialize Firebase
    // await Firebase.initializeApp();
    
    // Initialize notification service
    await NotificationService.instance.initialize();
    
    // Initialize location service
    await LocationService.instance.initialize();
    
    debugPrint('✅ All services initialized successfully');
  } catch (e) {
    debugPrint('❌ Failed to initialize services: $e');
  }
}

class SmartTouristSafetyApp extends ConsumerWidget {
  const SmartTouristSafetyApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final router = ref.watch(appRouterProvider);
    
    return ScreenUtilInit(
      designSize: const Size(375, 812), // iPhone 13 dimensions
      minTextAdapt: true,
      splitScreenMode: true,
      builder: (context, child) {
        return MaterialApp.router(
          title: AppConfig.appName,
          debugShowCheckedModeBanner: false,
          
          // Theme configuration
          theme: AppTheme.lightTheme,
          darkTheme: AppTheme.darkTheme,
          themeMode: ThemeMode.system,
          
          // Routing configuration
          routerConfig: router,
          
          // Localization (add when implementing multi-language)
          // localizationsDelegates: AppLocalizations.localizationsDelegates,
          // supportedLocales: AppLocalizations.supportedLocales,
          
          builder: (context, child) {
            // Handle responsive layout
            return MediaQuery(
              data: MediaQuery.of(context).copyWith(
                textScaleFactor: MediaQuery.of(context).textScaleFactor.clamp(0.8, 1.2),
              ),
              child: child ?? const SizedBox(),
            );
          },
        );
      },
    );
  }
}

// Global error handler for Flutter errors
class AppErrorHandler {
  static void initialize() {
    FlutterError.onError = (FlutterErrorDetails details) {
      FlutterError.presentError(details);
      
      // Log to crash reporting service
      debugPrint('Flutter Error: ${details.exception}');
      debugPrint('Stack Trace: ${details.stack}');
      
      // Send to crash reporting service in production
      // FirebaseCrashlytics.instance.recordFlutterError(details);
    };
  }
}
